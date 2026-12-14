/* global Buffer */
import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { fetchSources, incomplete, manifestName } from "./fetch.mjs";

const BODY = "CODGEO;P22_LOG\n06088;230000\n";
const SHA = createHash("sha256").update(BODY).digest("hex");
const RETRY = { attempts: 3, waitMs: 1 };
// The smallest things that open and close like a Parquet file and like a zip archive.
const PARQUET = Buffer.from("PAR1 columns, then the footer PAR1");
const ZIP = Buffer.concat([
  Buffer.from([0x50, 0x4b, 0x03, 0x04]),
  Buffer.from("one entry"),
  Buffer.from([0x50, 0x4b, 0x05, 0x06]),
  Buffer.alloc(18),
]);

let server;
let base;
let flaky = 0;
let healing = 0;

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === "/ok.csv") return response.end(BODY);
    if (request.url === "/moved.csv") {
      response.writeHead(302, { location: "/ok.csv" });
      return response.end();
    }
    if (request.url === "/flaky.csv") {
      flaky += 1;
      if (flaky < 3) {
        response.writeHead(503);
        return response.end();
      }
      return response.end(BODY);
    }
    if (request.url === "/empty.csv") return response.end();
    if (request.url === "/whole.parquet") return response.end(PARQUET);
    if (request.url === "/whole.zip") return response.end(ZIP);
    // A server that stops in the middle and ends the answer cleanly, with no length announced.
    if (request.url === "/cut.parquet") {
      response.write(PARQUET.subarray(0, 12));
      return response.end();
    }
    if (request.url === "/cut.zip") {
      response.write(ZIP.subarray(0, 10));
      return response.end();
    }
    if (request.url === "/healing.parquet") {
      healing += 1;
      if (healing < 2) {
        response.write(PARQUET.subarray(0, 12));
        return response.end();
      }
      return response.end(PARQUET);
    }
    response.writeHead(404);
    response.end();
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${server.address().port}`;
});

afterAll(() => new Promise((resolve) => server.close(resolve)));

const source = (id, paths) => ({
  id,
  title: id,
  publisher: "Test",
  licence: "Licence Ouverte 2.0",
  attribution: "Test",
  page: `${base}/`,
  grain: "commune",
  files: paths.map((path) => ({ name: path.slice(1), url: `${base}${path}` })),
});

async function run(sources) {
  const out = await mkdtemp(join(tmpdir(), "areopagus-data-"));
  const now = new Date("2026-11-18T20:00:00.000Z");
  const manifest = await fetchSources(sources, out, { now, retry: RETRY });
  return { out, manifest };
}

describe("fetchSources", () => {
  it("keeps the file unchanged under a name that carries its hash", async () => {
    const { out, manifest } = await run([source("one", ["/ok.csv"])]);
    const [file] = manifest.sources[0].files;
    expect(file).toMatchObject({
      name: "ok.csv",
      key: `raw/one/${SHA.slice(0, 12)}-ok.csv`,
      bytes: BODY.length,
      sha256: SHA,
    });
    expect(await readFile(join(out, file.key), "utf8")).toBe(BODY);
    expect(manifest.failures).toEqual([]);
    expect(manifest.sources[0]).toMatchObject({
      licence: "Licence Ouverte 2.0",
      fetchedAt: manifest.generatedAt,
    });
    await rm(out, { recursive: true });
  });

  it("follows a redirect and records where the file really came from", async () => {
    const { out, manifest } = await run([source("one", ["/moved.csv"])]);
    const [file] = manifest.sources[0].files;
    expect(file.sha256).toBe(SHA);
    expect(file.finalUrl).toBe(`${base}/ok.csv`);
    await rm(out, { recursive: true });
  });

  it("tries again when the server stumbles", async () => {
    flaky = 0;
    const { out, manifest } = await run([source("one", ["/flaky.csv"])]);
    expect(manifest.failures).toEqual([]);
    expect(flaky).toBe(3);
    await rm(out, { recursive: true });
  });

  it("lists a file it could not fetch and still keeps the others", async () => {
    const { out, manifest } = await run([
      source("one", ["/missing.csv", "/ok.csv"]),
      source("two", ["/empty.csv"]),
    ]);
    expect(manifest.sources[0].files.map((f) => f.name)).toEqual(["ok.csv"]);
    expect(manifest.failures.map((f) => [f.id, f.name, f.error])).toEqual([
      ["one", "missing.csv", "HTTP 404"],
      ["two", "empty.csv", "empty file"],
    ]);
    expect(await readdir(out)).toEqual(["raw"]);
    await rm(out, { recursive: true });
  });
});

describe("a file cut short", () => {
  it("is not kept: the run lists it and says what is missing", async () => {
    const { out, manifest } = await run([
      source("one", ["/cut.parquet", "/whole.parquet"]),
      source("two", ["/cut.zip", "/whole.zip"]),
    ]);
    expect(manifest.sources.map((s) => s.files.map((f) => f.name))).toEqual([
      ["whole.parquet"],
      ["whole.zip"],
    ]);
    expect(manifest.failures.map((f) => [f.name, f.error])).toEqual([
      ["cut.parquet", "cut short: a Parquet file without its end"],
      ["cut.zip", "cut short: a zip archive without its end"],
    ]);
    expect(await readdir(join(out, "raw", "one"))).toHaveLength(1);
    await rm(out, { recursive: true });
  });

  it("is asked for again, and kept once it comes whole", async () => {
    healing = 0;
    const { out, manifest } = await run([source("one", ["/healing.parquet"])]);
    expect(manifest.failures).toEqual([]);
    expect(healing).toBe(2);
    expect(manifest.sources[0].files[0].bytes).toBe(PARQUET.length);
    await rm(out, { recursive: true });
  });
});

describe("incomplete", () => {
  it("tells a whole file from a cut one, and leaves other kinds alone", async () => {
    const dir = await mkdtemp(join(tmpdir(), "areopagus-whole-"));
    const check = async (bytes) => {
      const path = join(dir, "file");
      await writeFile(path, bytes);
      return incomplete(path);
    };
    expect(await check(PARQUET)).toBeUndefined();
    expect(await check(PARQUET.subarray(0, 20))).toBe("a Parquet file without its end");
    expect(await check(Buffer.from("PAR1"))).toBe("a Parquet file without its end");
    expect(await check(ZIP)).toBeUndefined();
    expect(await check(Buffer.concat([ZIP, Buffer.from("a comment")]))).toBeUndefined();
    expect(await check(ZIP.subarray(0, 12))).toBe("a zip archive without its end");
    expect(await check(Buffer.from("CODGEO;P22_LOG\n06088;230000\n"))).toBeUndefined();
    expect(await check(Buffer.alloc(0))).toBeUndefined();
    await rm(dir, { recursive: true });
  });
});

describe("manifestName", () => {
  it("is one sortable file per run", () => {
    expect(manifestName(new Date("2026-11-18T20:00:00.000Z"))).toBe(
      "manifests/2026-11-18T20-00-00-000Z.json",
    );
  });
});
