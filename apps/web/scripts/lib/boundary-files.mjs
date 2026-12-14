// What scripts/fetch-boundary.mjs writes: the file of one outline and the list of all of them.

/** Where the outline of a French commune comes from. */
export const FRENCH_COMMUNES = {
  publisher: "data.gouv.fr, IGN",
  licence: "ODbL 1.0",
  attribution: "Contours administratifs, data.gouv.fr, from ADMIN EXPRESS by IGN",
  page: "https://www.data.gouv.fr/datasets/contours-administratifs",
  url: (insee) => `https://geo.api.gouv.fr/communes/${insee}?format=geojson&geometry=contour`,
};

const PLACE = /^\d{1,12}$/;
// Five characters; Corsica is 2A and 2B.
const INSEE = /^(\d{2}|2[AB])\d{3}$/;

/** Reads --place, --insee and --file. Throws a sentence the person can act on. */
export function readArguments(argv) {
  const found = {};
  for (let i = 0; i < argv.length; i++) {
    const name = argv[i];
    if (!["--place", "--insee", "--file"].includes(name)) throw new Error(`unknown option ${name}`);
    const value = argv[++i];
    if (value === undefined || value.startsWith("--")) throw new Error(`${name} needs a value`);
    found[name.slice(2)] = value;
  }
  if (!PLACE.test(found.place ?? "")) {
    throw new Error("--place: the number at the end of the address of the place page");
  }
  if (!INSEE.test(found.insee ?? "")) {
    throw new Error("--insee: the five-character Insee code of the commune, such as 06088");
  }
  return found;
}

/** The file of one outline: the fields one per line, then one ring per line. */
export function serializeBoundary(boundary) {
  const { polygons, ...fields } = boundary;
  const head = Object.entries(fields)
    .map(([key, value]) => `  ${JSON.stringify(key)}: ${JSON.stringify(value)},\n`)
    .join("");
  const body = polygons
    .map(
      (polygon) =>
        `    [\n${polygon.map((ring) => `      ${JSON.stringify(ring)}`).join(",\n")}\n    ]`,
    )
    .join(",\n");
  return `{\n${head}  "polygons": [\n${body}\n  ]\n}\n`;
}

/** The list of outlines the app imports, from the ids of the files, smallest id first. */
export function renderIndex(places) {
  const ids = [...new Set(places)];
  for (const id of ids) if (!PLACE.test(id)) throw new Error(`not a place id: ${id}`);
  ids.sort((a, b) => Number(a) - Number(b));
  const imports = ids.map((id) => `import b${id} from "./${id}.json";\n`).join("");
  return (
    "// Written by scripts/fetch-boundary.mjs from the files beside it. Do not edit by hand.\n" +
    'import type { Boundary } from "../boundary";\n' +
    imports +
    "\n" +
    `export const BOUNDARIES: Boundary[] = [${ids.map((id) => `b${id}`).join(", ")}];\n`
  );
}
