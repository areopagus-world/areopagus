/* global console, process, fetch, Buffer, URL */
// Fetches the outline of one place and keeps it with the app, in src/places/boundaries.
// Run it on your own machine, then commit what it wrote:
//   pnpm --filter @areopagus/web boundary --place 2990440 --insee 06088
//   pnpm --filter @areopagus/web boundary --place 2990440 --insee 06088 --file contour.geojson
// --place is the id of the place in the app (the number at the end of its address), --insee the
// code of the French commune. Other countries need their own source; see ADR 0013.
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import ts from "typescript";
import {
  FRENCH_COMMUNES,
  readArguments,
  renderIndex,
  serializeBoundary,
} from "./lib/boundary-files.mjs";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const places = join(app, "src", "places");
const out = join(places, "boundaries");

/** The checks and measures of src/places/boundary.ts, transpiled on the fly; it imports nothing. */
function boundaryModule() {
  const work = mkdtempSync(join(tmpdir(), "areopagus-boundary-"));
  try {
    writeFileSync(join(work, "package.json"), '{"type":"commonjs"}');
    const { outputText } = ts.transpileModule(readFileSync(join(places, "boundary.ts"), "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
    });
    writeFileSync(join(work, "boundary.js"), outputText);
    return createRequire(join(work, "index.js"))("./boundary.js");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

try {
  const { place, insee, file } = readArguments(process.argv.slice(2));
  const source = FRENCH_COMMUNES;
  const url = source.url(insee);
  let raw;
  if (file) {
    raw = readFileSync(file);
  } else {
    console.log(`fetching ${url}`);
    const response = await fetch(url, { headers: { accept: "application/json" } }).catch(
      (cause) => {
        throw new Error(`could not reach ${new URL(url).hostname}: ${cause.cause?.code ?? cause}`);
      },
    );
    if (!response.ok) throw new Error(`${new URL(url).hostname} answered ${response.status}`);
    raw = Buffer.from(await response.arrayBuffer());
  }
  const feature = JSON.parse(raw.toString("utf8"));
  const told = feature?.properties ?? {};
  if (told.code !== insee) {
    throw new Error(`asked for commune ${insee}, the answer is about ${told.code ?? "nothing"}`);
  }
  const { areaKm2, bounds, checkBoundary, pointCount, polygonsFromGeoJson } = boundaryModule();
  const boundary = {
    place,
    name: String(told.nom ?? ""),
    code: insee,
    publisher: source.publisher,
    licence: source.licence,
    attribution: source.attribution,
    page: source.page,
    url,
    fetched: new Date().toISOString().slice(0, 10),
    sha256: createHash("sha256").update(raw).digest("hex"),
    polygons: polygonsFromGeoJson(feature),
  };
  const problems = checkBoundary(boundary);
  if (problems.length > 0) throw new Error(`the outline cannot be kept: ${problems.join("; ")}`);

  mkdirSync(out, { recursive: true });
  writeFileSync(join(out, `${place}.json`), serializeBoundary(boundary));
  const ids = readdirSync(out)
    .filter((name) => /^\d+\.json$/.test(name))
    .map((name) => name.slice(0, -5));
  const index = join(out, "index.ts");
  writeFileSync(
    index,
    await format(renderIndex(ids), { ...(await resolveConfig(index)), filepath: index }),
  );

  const box = bounds(boundary);
  console.log(
    `${boundary.name} (${insee}): ${pointCount(boundary)} points, ${areaKm2(boundary).toFixed(1)} km²`,
  );
  console.log(
    `from ${box.south.toFixed(4)}, ${box.west.toFixed(4)} to ${box.north.toFixed(4)}, ${box.east.toFixed(4)}`,
  );
  console.log(
    `written to src/places/boundaries/${place}.json; ${ids.length} outline(s) in the app`,
  );
  console.log(`check that /places/${place} in the app is ${boundary.name}, then commit the folder`);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
