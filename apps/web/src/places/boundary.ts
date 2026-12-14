// The outline of a place: what a boundary file holds, how it is checked and how it is drawn.
// No imports here: scripts/fetch-boundary.mjs transpiles this file alone to check what it writes.

/** A closed line of [longitude, latitude] points; the last point repeats the first. */
export type Ring = number[][];
/** An outer ring, then the holes inside it. */
export type Polygon = Ring[];

/** The outline of a place as its publisher drew it, with where it came from. */
export interface Boundary {
  /** Id of the place in the places table (GeoNames). */
  place: string;
  name: string;
  /** Code of the place at the publisher, such as the Insee code of a French commune. */
  code: string;
  publisher: string;
  licence: string;
  attribution: string;
  /** The page that describes the data. */
  page: string;
  /** The address the outline was fetched from. */
  url: string;
  /** Day of the fetch, YYYY-MM-DD. */
  fetched: string;
  /** SHA-256 of the answer as it arrived, before anything was dropped from it. */
  sha256: string;
  polygons: Polygon[];
}

/** An outline heavier than this is not bundled with the app; it has to be generalised first. */
export const MAX_POINTS = 5000;

const TEXT_FIELDS = ["name", "code", "publisher", "licence", "attribution"] as const;
const isPoint = (point: unknown): point is number[] =>
  Array.isArray(point) &&
  point.length >= 2 &&
  Number.isFinite(point[0]) &&
  Number.isFinite(point[1]) &&
  Math.abs(point[0] as number) <= 180 &&
  Math.abs(point[1] as number) <= 90;

/**
 * Reads the polygons of a GeoJSON feature or geometry. Keeps longitude and latitude to six
 * decimals (about ten centimetres) unless told otherwise, closes rings left open and refuses
 * anything else.
 */
export function polygonsFromGeoJson(value: unknown, decimals = 6): Polygon[] {
  const unit = 10 ** decimals;
  const round = (number: number) => Math.round(number * unit) / unit;
  const outer = value as { type?: unknown; geometry?: unknown } | null;
  const geometry = (outer?.type === "Feature" ? outer.geometry : outer) as {
    type?: unknown;
    coordinates?: unknown;
  } | null;
  const shapes =
    geometry?.type === "Polygon"
      ? [geometry.coordinates]
      : geometry?.type === "MultiPolygon"
        ? geometry.coordinates
        : undefined;
  if (!Array.isArray(shapes) || shapes.length === 0) {
    throw new Error("not a GeoJSON polygon or multipolygon");
  }
  return shapes.map((shape, s) => {
    if (!Array.isArray(shape) || shape.length === 0) throw new Error(`polygon ${s + 1} is empty`);
    return shape.map((line, r) => {
      const at = `polygon ${s + 1}, ring ${r + 1}`;
      if (!Array.isArray(line)) throw new Error(`${at}: not a list of points`);
      const ring = line.map((point, p) => {
        if (!isPoint(point))
          throw new Error(`${at}: point ${p + 1} is not a longitude and latitude`);
        return [round(point[0] as number), round(point[1] as number)];
      });
      const first = ring[0];
      const last = ring[ring.length - 1];
      if (first && last && (first[0] !== last[0] || first[1] !== last[1])) ring.push([...first]);
      if (ring.length < 4) throw new Error(`${at}: fewer than three corners`);
      return ring;
    });
  });
}

/** What is wrong with a list of polygons, and how many points it holds. */
export function checkPolygons(polygons: unknown): { problems: string[]; points: number } {
  if (!Array.isArray(polygons) || polygons.length === 0) {
    return { problems: ["no polygons"], points: 0 };
  }
  const problems: string[] = [];
  let points = 0;
  for (const [p, polygon] of polygons.entries()) {
    if (!Array.isArray(polygon) || polygon.length === 0) {
      problems.push(`polygon ${p + 1} is empty`);
      continue;
    }
    for (const [r, ring] of polygon.entries()) {
      const at = `polygon ${p + 1}, ring ${r + 1}`;
      if (!Array.isArray(ring) || ring.length < 4 || !ring.every(isPoint)) {
        problems.push(`${at}: not a ring of longitudes and latitudes`);
        continue;
      }
      const first = ring[0] as number[];
      const last = ring[ring.length - 1] as number[];
      if (first[0] !== last[0] || first[1] !== last[1]) problems.push(`${at}: not closed`);
      points += ring.length;
    }
  }
  return { problems, points };
}

/** Everything wrong with a boundary file, as sentences. An empty list means it can be used. */
export function checkBoundary(value: unknown): string[] {
  const problems: string[] = [];
  const b = (value ?? {}) as Record<string, unknown>;
  const text = (key: string) => (typeof b[key] === "string" ? (b[key] as string) : "");
  if (!/^\d{1,12}$/.test(text("place"))) problems.push("place: not a place id");
  for (const key of TEXT_FIELDS) {
    if (text(key).trim() === "") problems.push(`${key} is missing`);
  }
  for (const key of ["page", "url"]) {
    if (!text(key).startsWith("https://")) problems.push(`${key}: must be an https address`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text("fetched"))) problems.push("fetched: not a day");
  if (!/^[0-9a-f]{64}$/.test(text("sha256"))) problems.push("sha256: not a SHA-256 in hex");
  const shape = checkPolygons(b.polygons);
  problems.push(...shape.problems);
  const points = shape.points;
  if (points > MAX_POINTS) problems.push(`${points} points: more than ${MAX_POINTS}`);
  return problems;
}

/** Whether a point lies inside the outline. A hole is outside. */
export function covers(boundary: Boundary, lon: number, lat: number): boolean {
  let inside = false;
  for (const polygon of boundary.polygons) {
    for (const ring of polygon) {
      for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const [x1 = 0, y1 = 0] = ring[i] ?? [];
        const [x2 = 0, y2 = 0] = ring[j] ?? [];
        if (y1 > lat !== y2 > lat && lon < ((x2 - x1) * (lat - y1)) / (y2 - y1) + x1) {
          inside = !inside;
        }
      }
    }
  }
  return inside;
}

/**
 * The outline of a place, if one is kept and the place lies inside it. The second condition keeps
 * a file filed under the wrong id from being drawn on another town's page.
 */
export function boundaryFor(
  boundaries: readonly Boundary[],
  place: { id: string; lat: number; lon: number },
): Boundary | undefined {
  return boundaries.find((b) => b.place === place.id && covers(b, place.lon, place.lat));
}

const EARTH_RADIUS_KM = 6371.0088;
const rad = (degrees: number) => (degrees * Math.PI) / 180;

function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 1; i < ring.length; i++) {
    const [lon1 = 0, lat1 = 0] = ring[i - 1] ?? [];
    const [lon2 = 0, lat2 = 0] = ring[i] ?? [];
    sum += rad(lon2 - lon1) * (2 + Math.sin(rad(lat1)) + Math.sin(rad(lat2)));
  }
  return Math.abs((sum * EARTH_RADIUS_KM * EARTH_RADIUS_KM) / 2);
}

/** The surface inside the outline on a sphere, holes taken out, in square kilometres. */
export function areaKm2(boundary: Boundary): number {
  let area = 0;
  for (const polygon of boundary.polygons) {
    polygon.forEach((ring, r) => {
      area += r === 0 ? ringArea(ring) : -ringArea(ring);
    });
  }
  return area;
}

/** How many points the outline holds, the closing ones included. */
export function pointCount(boundary: Boundary): number {
  return boundary.polygons.reduce(
    (sum, polygon) => sum + polygon.reduce((inner, ring) => inner + ring.length, 0),
    0,
  );
}

export interface Bounds {
  west: number;
  south: number;
  east: number;
  north: number;
}

/** The frame of a list of polygons. */
export function boundsOf(polygons: readonly Polygon[]): Bounds {
  const box: Bounds = { west: 180, south: 90, east: -180, north: -90 };
  for (const polygon of polygons) {
    for (const ring of polygon) {
      for (const [lon = 0, lat = 0] of ring) {
        box.west = Math.min(box.west, lon);
        box.east = Math.max(box.east, lon);
        box.south = Math.min(box.south, lat);
        box.north = Math.max(box.north, lat);
      }
    }
  }
  return box;
}

export function bounds(boundary: Boundary): Bounds {
  return boundsOf(boundary.polygons);
}

/** The size every picture of a place is drawn to fit, so that layers drawn apart lie on each other. */
export const PLACE_FRAME = { width: 560, maxHeight: 420, pad: 6 };

/** How a part of the Earth is laid on a picture: its size and where a point falls. */
export interface Fit {
  width: number;
  height: number;
  point: (lon: number, lat: number) => [number, number];
}

const tenth = (value: number) => Math.round(value * 10) / 10;

/**
 * Lays a frame of the Earth on a picture, north up. A place is small enough for a flat
 * projection: longitudes are shortened by the cosine of the middle latitude.
 */
export function fitFrame(
  box: Bounds,
  frame: { width: number; maxHeight: number; pad?: number },
): Fit {
  const pad = frame.pad ?? 0;
  const squeeze = Math.cos(rad((box.south + box.north) / 2));
  const spanX = Math.max((box.east - box.west) * squeeze, 1e-9);
  const spanY = Math.max(box.north - box.south, 1e-9);
  const scale = Math.min((frame.width - 2 * pad) / spanX, (frame.maxHeight - 2 * pad) / spanY);
  return {
    width: Math.ceil(tenth(spanX * scale + 2 * pad)),
    height: Math.ceil(tenth(spanY * scale + 2 * pad)),
    point: (lon, lat) => [
      tenth(pad + (lon - box.west) * squeeze * scale),
      tenth(pad + (box.north - lat) * scale),
    ],
  };
}

/** A number of tenths as SVG takes it at its shortest: 5 is ".5", -12 is "-1.2", 30 is "3". */
function tenths(n: number): string {
  const sign = n < 0 ? "-" : "";
  const whole = Math.floor(Math.abs(n) / 10);
  const rest = Math.abs(n) % 10;
  return `${sign}${whole === 0 && rest !== 0 ? "" : whole}${rest === 0 ? "" : `.${rest}`}`;
}

/**
 * Polygons as one SVG path; fill it with the even-odd rule so holes stay open. Points closer
 * than half a unit to the one before are left out, and every ring is written as a start and
 * short steps from point to point, so the path stays small whatever the detail of the source.
 */
export function ringsPath(polygons: readonly Polygon[], fit: Fit): string {
  let d = "";
  for (const polygon of polygons) {
    for (const ring of polygon) {
      // In tenths of a unit, as whole numbers, so that steps add up without drift.
      const kept: [number, number][] = [];
      for (const [lon = 0, lat = 0] of ring.slice(0, -1)) {
        const [x, y] = fit.point(lon, lat);
        const at: [number, number] = [Math.round(x * 10), Math.round(y * 10)];
        const last = kept[kept.length - 1];
        if (last && (at[0] - last[0]) ** 2 + (at[1] - last[1]) ** 2 < 25) continue;
        kept.push(at);
      }
      const [first, ...others] = kept;
      if (!first || others.length < 2) continue;
      d += `M${tenths(first[0])},${tenths(first[1])}l`;
      let [px, py] = first;
      let steps = "";
      for (const [x, y] of others) {
        const dx = tenths(x - px);
        const dy = tenths(y - py);
        // A minus sign separates two numbers by itself; otherwise a comma or a space does.
        steps += `${steps === "" || dx.startsWith("-") ? "" : " "}${dx}${dy.startsWith("-") ? "" : ","}${dy}`;
        [px, py] = [x, y];
      }
      d += `${steps}z`;
    }
  }
  return d;
}

export interface OutlinePicture {
  /** SVG path of every ring; fill it with the even-odd rule so holes stay open. */
  d: string;
  width: number;
  height: number;
}

/** The outline as an SVG path that fits a frame, north up. */
export function outlinePath(
  boundary: Boundary,
  frame: { width: number; maxHeight: number; pad?: number },
): OutlinePicture {
  const fit = fitFrame(bounds(boundary), frame);
  return { d: ringsPath(boundary.polygons, fit), width: fit.width, height: fit.height };
}
