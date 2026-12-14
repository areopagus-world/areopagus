/* global URL */
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const SCRIPT = fileURLToPath(new URL("./describe.sh", import.meta.url));
const has = (tool, flag) => spawnSync(tool, [flag]).status === 0;
// The script reads archives with unzip; the test builds them with Python.
const ready = has("unzip", "-v") && has("python3", "--version") && has("bash", "--version");

// Writes a zip archive of the given entries: name -> text.
const ZIP = `
import json, sys, zipfile
with zipfile.ZipFile(sys.argv[1], "w") as archive:
    for name, text in json.loads(sys.argv[2]).items():
        archive.writestr(name, text)
`;

describe.skipIf(!ready)("describe.sh", () => {
  let dir;
  let report;
  const section = (name) => {
    const from = report.indexOf(`## raw/${name}`);
    const to = report.indexOf("\n## ", from + 1);
    return report.slice(from, to === -1 ? undefined : to);
  };

  beforeAll(() => {
    dir = mkdtempSync(join(tmpdir(), "areopagus-describe-"));
    const raw = join(dir, "raw", "one");
    mkdirSync(raw, { recursive: true });
    writeFileSync(join(raw, "plain.csv"), "CODGEO;P22_LOG\n06088;230000\n06011;3000\n");
    writeFileSync(join(raw, "broken.parquet"), "this is not a Parquet file");
    const zip = (name, entries) =>
      execFileSync("python3", ["-c", ZIP, join(raw, name), JSON.stringify(entries)]);
    zip("tables.zip", { "data.csv": "IRIS;COM\n060880101;06088\n", "doc.pdf": "%PDF" });
    zip("promised.parquet", { "inside.csv": "a,b\n1,2\n" });
    report = execFileSync("bash", [SCRIPT, dir], { encoding: "utf8" });
  });

  afterAll(() => rmSync(dir, { recursive: true, force: true }));

  it("shows the first lines of a CSV and its size", () => {
    const text = section("one/plain.csv");
    expect(text).toContain("39 bytes");
    expect(text).toContain("CODGEO;P22_LOG\n06088;230000\n");
    expect(text).not.toContain("06011");
  });

  it("lists the entries of an archive and looks inside the tables", () => {
    const text = section("one/tables.zip");
    expect(text).toContain("- data.csv");
    expect(text).toContain("IRIS;COM\n060880101;06088");
    expect(text).toContain("- doc.pdf");
    expect(text).not.toContain("The name says");
  });

  it("reads an archive as an archive even when its name promises a single file", () => {
    const text = section("one/promised.parquet");
    expect(text).toContain("The name says a Parquet file; the file is a zip archive.");
    expect(text).toContain("- inside.csv");
    expect(text).toContain("a,b\n1,2");
  });

  it("says a file it cannot place is not described", () => {
    expect(section("one/broken.parquet")).toContain("not described");
  });
});
