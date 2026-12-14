// The districts inside a place: what the files hold, how they are checked and how they are drawn.
// Only ./boundary is imported: scripts/build-districts.mjs transpiles these two files on their own.
import {
  boundsOf,
  checkPolygons,
  fitFrame,
  PLACE_FRAME,
  polygonsFromGeoJson,
  ringsPath,
  type Boundary,
  type Polygon,
} from "./boundary";

/** One district as its publisher names it. In France an Iris, with its nine-character code. */
export interface District {
  code: string;
  name: string;
  /** The publisher's own kind of district. Iris: H housing, A activity, D other, Z whole commune. */
  type: string;
}

export interface DistrictShape extends District {
  polygons: Polygon[];
}

/** The file of the raw layer the districts were cut from (ADR 0011). */
export interface DistrictSource {
  /** Id of the source in data/sources.json. */
  id: string;
  publisher: string;
  licence: string;
  attribution: string;
  page: string;
  /** Where the file lies in the bucket. */
  key: string;
  /** SHA-256 of that file. */
  sha256: string;
  /** Day it was fetched, YYYY-MM-DD. */
  fetched: string;
}

/** Every district of a place with its shape. Kept beside the app, never loaded by it. */
export interface DistrictGeometry {
  /** Id of the place in the places table (GeoNames). */
  place: string;
  name: string;
  /** Code of the place at the publisher, such as the Insee code of a French commune. */
  code: string;
  source: DistrictSource;
  districts: DistrictShape[];
}

/** What the app loads: the names of the districts and the size of their picture. */
export interface DistrictList {
  place: string;
  code: string;
  source: DistrictSource;
  picture: { width: number; height: number; sha256: string };
  districts: District[];
}

/** Shapes heavier than this are refused; they are not loaded by the app, but they live in git. */
export const MAX_DISTRICT_POINTS = 250_000;

const DISTRICT_CODE = /^[0-9AB]{9}$/;
const SOURCE_TEXT = ["id", "publisher", "licence", "attribution"] as const;

/**
 * Reads the districts of one commune from rows of the form
 * { commune, code, name, type, geometry }, the geometry in GeoJSON. Rows of other communes are
 * passed over. Coordinates keep five decimals, about a metre. Smallest code first.
 */
export function districtsFromRows(rows: readonly unknown[], commune: string): DistrictShape[] {
  const found = new Map<string, DistrictShape>();
  for (const row of rows) {
    const r = (row ?? {}) as Record<string, unknown>;
    if (r.commune !== commune) continue;
    const code = typeof r.code === "string" ? r.code : "";
    if (!DISTRICT_CODE.test(code) || !code.startsWith(commune)) {
      throw new Error(`"${code}" is not the code of a district of ${commune}`);
    }
    if (found.has(code)) throw new Error(`district ${code} comes twice`);
    const name = typeof r.name === "string" ? r.name.trim() : "";
    if (name === "") throw new Error(`district ${code} has no name`);
    let polygons: Polygon[];
    try {
      polygons = polygonsFromGeoJson(r.geometry, 5);
    } catch (error) {
      throw new Error(`district ${code}: ${error instanceof Error ? error.message : error}`);
    }
    found.set(code, { code, name, type: typeof r.type === "string" ? r.type : "", polygons });
  }
  if (found.size === 0) throw new Error(`no district of ${commune} in the rows`);
  return [...found.values()].sort((a, b) => (a.code < b.code ? -1 : 1));
}

/** Everything wrong with a file of district shapes, as sentences. */
export function checkDistrictGeometry(value: unknown): string[] {
  const problems: string[] = [];
  const g = (value ?? {}) as Record<string, unknown>;
  const text = (from: Record<string, unknown>, key: string) =>
    typeof from[key] === "string" ? (from[key] as string) : "";
  if (!/^\d{1,12}$/.test(text(g, "place"))) problems.push("place: not a place id");
  if (text(g, "name").trim() === "") problems.push("name is missing");
  const commune = text(g, "code");
  if (commune.trim() === "") problems.push("code is missing");
  const source = (g.source ?? {}) as Record<string, unknown>;
  for (const key of SOURCE_TEXT) {
    if (text(source, key).trim() === "") problems.push(`source: ${key} is missing`);
  }
  if (!text(source, "page").startsWith("https://")) problems.push("source: page must be https");
  if (!text(source, "key").startsWith("raw/")) problems.push("source: key is not in the raw layer");
  if (!/^[0-9a-f]{64}$/.test(text(source, "sha256"))) problems.push("source: sha256 is not one");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text(source, "fetched")))
    problems.push("source: fetched is not a day");
  const districts = g.districts;
  if (!Array.isArray(districts) || districts.length === 0) return [...problems, "no districts"];
  const seen = new Set<string>();
  let points = 0;
  let before = "";
  for (const [i, entry] of districts.entries()) {
    const d = (entry ?? {}) as Record<string, unknown>;
    const code = text(d, "code");
    const at = code || `district ${i + 1}`;
    if (!DISTRICT_CODE.test(code) || !code.startsWith(commune)) {
      problems.push(`${at}: not the code of a district of ${commune}`);
    }
    if (seen.has(code)) problems.push(`${at}: comes twice`);
    if (code < before) problems.push(`${at}: out of order`);
    seen.add(code);
    before = code;
    if (text(d, "name").trim() === "") problems.push(`${at}: name is missing`);
    if (typeof d.type !== "string") problems.push(`${at}: type is missing`);
    const shape = checkPolygons(d.polygons);
    problems.push(...shape.problems.map((problem) => `${at}: ${problem}`));
    points += shape.points;
  }
  if (points > MAX_DISTRICT_POINTS) {
    problems.push(`${points} points: more than ${MAX_DISTRICT_POINTS}`);
  }
  return problems;
}

/** How many points the shapes hold, the closing ones included. */
export function districtPoints(geometry: DistrictGeometry): number {
  return geometry.districts.reduce(
    (sum, district) =>
      sum +
      district.polygons.reduce(
        (p, polygon) => p + polygon.reduce((r, ring) => r + ring.length, 0),
        0,
      ),
    0,
  );
}

/**
 * Codes of the districts that lie outside the frame of the place by more than a hundredth of a
 * degree, about a kilometre. Any at all means the districts and the outline are not of one place.
 */
export function strays(geometry: DistrictGeometry, boundary: Boundary): string[] {
  const frame = boundsOf(boundary.polygons);
  const slack = 0.01;
  return geometry.districts
    .filter((district) => {
      const box = boundsOf(district.polygons);
      return (
        box.west < frame.west - slack ||
        box.east > frame.east + slack ||
        box.south < frame.south - slack ||
        box.north > frame.north + slack
      );
    })
    .map((district) => district.code);
}

const escapeXml = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c,
  );

const EMBER = "#ff4a1c";

/**
 * The districts of a place as one SVG file, the outline of the place drawn over them. It is laid
 * on the frame of the outline, the same one the place page uses for the outline alone.
 */
export function districtsPicture(
  geometry: DistrictGeometry,
  boundary: Boundary,
): { svg: string; width: number; height: number } {
  const fit = fitFrame(boundsOf(boundary.polygons), PLACE_FRAME);
  const paths = geometry.districts
    .map((district) => {
      const d = ringsPath(district.polygons, fit);
      return d
        ? `<path id="d${district.code}" d="${d}"><title>${escapeXml(district.name)}</title></path>\n`
        : "";
    })
    .join("");
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${fit.width} ${fit.height}" width="${fit.width}" height="${fit.height}">` +
    "<style>path{vector-effect:non-scaling-stroke;stroke-linejoin:round}</style>\n" +
    `<g fill="${EMBER}" fill-opacity=".07" fill-rule="evenodd" stroke="${EMBER}" stroke-opacity=".6" stroke-width=".7">\n` +
    paths +
    "</g>\n" +
    `<path d="${ringsPath(boundary.polygons, fit)}" fill="none" stroke="${EMBER}" stroke-width="1.6"/>\n` +
    "</svg>\n";
  return { svg, width: fit.width, height: fit.height };
}

/** What the app loads about the districts of a place; `sha256` is the hash of their picture. */
export function districtList(
  geometry: DistrictGeometry,
  picture: { width: number; height: number },
  sha256: string,
): DistrictList {
  return {
    place: geometry.place,
    code: geometry.code,
    source: geometry.source,
    picture: { width: picture.width, height: picture.height, sha256 },
    districts: geometry.districts.map(({ code, name, type }) => ({ code, name, type })),
  };
}

export function districtsFor(
  lists: readonly DistrictList[],
  placeId: string,
): DistrictList | undefined {
  return lists.find((list) => list.place === placeId);
}
