/* global console, process */
// Builds the districts of every place that has an outline: their shapes, their picture and the
// list the app loads. See ADR 0014 and src/places/districts/README.md.
//
//   pnpm --filter @areopagus/web districts            cut the shapes out of the raw layer, then draw
//   pnpm --filter @areopagus/web districts --redraw   draw again from the shapes already kept
//
// Cutting needs the raw layer on disk, by default in .data at the root of the repository: the
// manifests and the file of Contours... IRIS, as the districts workflow lays them out, and the
// Python module duckdb. Drawing needs nothing but the repository.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { format, resolveConfig } from "prettier";
import ts from "typescript";
import { renderIndex } from "./lib/boundary-files.mjs";
import { DISTRICT_INDEX, INSEE, latestSource, serializeGeometry } from "./lib/district-files.mjs";

const app = join(dirname(fileURLToPath(import.meta.url)), "..");
const root = join(app, "..", "..");
const places = join(app, "src", "places");
const shapesDir = join(app, "data", "districts");
const picturesDir = join(app, "public", "map", "districts");
const listsDir = join(places, "districts");

/** src/places/districts.ts and the module it imports, transpiled on the fly. */
function districtsModule() {
  const work = mkdtempSync(join(tmpdir(), "areopagus-districts-"));
  try {
    writeFileSync(join(work, "package.json"), '{"type":"commonjs"}');
    for (const name of ["boundary", "districts"]) {
      const { outputText } = ts.transpileModule(readFileSync(join(places, `${name}.ts`), "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      });
      writeFileSync(join(work, `${name}.js`), outputText);
    }
    return createRequire(join(work, "index.js"))("./districts.js");
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));
const jsonFiles = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((name) => /^\d+\.json$/.test(name)) : [];

function sha256Of(path) {
  return new Promise((done, fail) => {
    const hash = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => hash.update(chunk))
      .on("end", () => done(hash.digest("hex")))
      .on("error", fail);
  });
}

/** The rows of the given communes from the file of Contours... IRIS. */
function irisRows(file, communes) {
  const script = join(root, "scripts", "data", "iris-of-communes.py");
  const run = spawnSync("python3", [script, file, ...communes], {
    encoding: "utf8",
    maxBuffer: 1024 * 1024 * 1024,
  });
  if (run.error) throw new Error(`python3 could not be started: ${run.error.message}`);
  if (run.status !== 0) {
    throw new Error(`the districts could not be read: ${run.stderr.trim().split("\n").pop()}`);
  }
  return run.stdout
    .split("\n")
    .filter((line) => line !== "")
    .map((line) => JSON.parse(line));
}

async function cut(data, outlines, { districtsFromRows, checkDistrictGeometry }) {
  const manifestsDir = join(data, "manifests");
  if (!existsSync(manifestsDir)) {
    throw new Error(`no raw layer in ${data}: run the districts workflow, or pass --redraw`);
  }
  const manifests = readdirSync(manifestsDir)
    .filter((name) => name.endsWith(".json"))
    .map((name) => readJson(join(manifestsDir, name)));
  const source = latestSource(manifests, "contours-iris-");
  const file = join(data, source.key);
  if (!existsSync(file)) throw new Error(`${source.key} is not in ${data}`);
  const hash = await sha256Of(file);
  if (hash !== source.sha256) {
    throw new Error(`${source.key}: the file does not have the hash its manifest gives`);
  }
  console.log(`cutting from ${source.key}`);
  const french = outlines.filter((outline) => INSEE.test(outline.code));
  for (const outline of outlines) {
    if (!french.includes(outline))
      console.log(`${outline.name}: not a French commune, passed over`);
  }
  if (french.length === 0) return;
  const rows = irisRows(
    file,
    french.map((outline) => outline.code),
  );
  mkdirSync(shapesDir, { recursive: true });
  for (const outline of french) {
    const geometry = {
      place: outline.place,
      name: outline.name,
      code: outline.code,
      source,
      districts: districtsFromRows(rows, outline.code),
    };
    const problems = checkDistrictGeometry(geometry);
    if (problems.length > 0) {
      throw new Error(`${outline.name}: ${problems.slice(0, 5).join("; ")}`);
    }
    writeFileSync(join(shapesDir, `${outline.place}.json`), serializeGeometry(geometry));
  }
}

async function draw(outlines, lib) {
  mkdirSync(picturesDir, { recursive: true });
  mkdirSync(listsDir, { recursive: true });
  const ids = [];
  for (const name of jsonFiles(shapesDir)) {
    const geometry = readJson(join(shapesDir, name));
    const problems = lib.checkDistrictGeometry(geometry);
    if (problems.length > 0) throw new Error(`${name}: ${problems.slice(0, 5).join("; ")}`);
    const outline = outlines.find((candidate) => candidate.place === geometry.place);
    if (!outline) throw new Error(`${name}: the place has no outline in src/places/boundaries`);
    const astray = lib.strays(geometry, outline);
    if (astray.length > 0) {
      throw new Error(`${name}: districts outside the outline of the place: ${astray.join(", ")}`);
    }
    const picture = lib.districtsPicture(geometry, outline);
    const hash = createHash("sha256").update(picture.svg).digest("hex");
    writeFileSync(join(picturesDir, `${geometry.place}.svg`), picture.svg);
    const listPath = join(listsDir, `${geometry.place}.json`);
    const list = JSON.stringify(lib.districtList(geometry, picture, hash));
    writeFileSync(
      listPath,
      await format(list, { ...(await resolveConfig(listPath)), filepath: listPath }),
    );
    ids.push(geometry.place);
    console.log(
      `${geometry.name} (${geometry.code}): ${geometry.districts.length} districts, ` +
        `${lib.districtPoints(geometry)} points, picture ${Math.round(picture.svg.length / 1024)} KB`,
    );
  }
  const index = join(listsDir, "index.ts");
  writeFileSync(
    index,
    await format(renderIndex(ids, DISTRICT_INDEX), {
      ...(await resolveConfig(index)),
      filepath: index,
    }),
  );
  console.log(`${ids.length} place(s) with districts in the app`);
}

try {
  const args = process.argv.slice(2);
  const redraw = args.includes("--redraw");
  const dataAt = args.indexOf("--data");
  const data = dataAt >= 0 && args[dataAt + 1] ? resolve(args[dataAt + 1]) : join(root, ".data");
  const unknown = args.filter(
    (arg, i) => arg !== "--redraw" && arg !== "--data" && i !== dataAt + 1,
  );
  if (unknown.length > 0) throw new Error(`unknown option ${unknown[0]}`);
  const lib = districtsModule();
  const outlines = jsonFiles(join(places, "boundaries")).map((name) =>
    readJson(join(places, "boundaries", name)),
  );
  if (!redraw) await cut(data, outlines, lib);
  await draw(outlines, lib);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
