import { describe, expect, it } from "vitest";
import { renderIndex } from "./boundary-files.mjs";
import { DISTRICT_INDEX, INSEE, latestSource, serializeGeometry } from "./district-files.mjs";

const source = (id, key, over = {}) => ({
  id,
  publisher: "IGN, Insee",
  licence: "Licence Ouverte 2.0",
  attribution: "IGN, Insee",
  page: "https://www.data.gouv.fr/datasets/contours-iris-r-2",
  fetchedAt: "2026-12-14T21:22:35.732Z",
  files: [{ name: "contours_iris.parquet", key, sha256: "a".repeat(64) }],
  ...over,
});

describe("latestSource", () => {
  it("takes the latest edition from the newest run that holds one", () => {
    const manifests = [
      {
        generatedAt: "2026-12-01T00:00:00.000Z",
        sources: [source("contours-iris-2026", "raw/old")],
      },
      {
        generatedAt: "2026-12-14T21:22:35.732Z",
        sources: [
          source("rp-iris-logement-2022", "raw/census"),
          source("contours-iris-2025", "raw/2025"),
          source("contours-iris-2026", "raw/2026"),
        ],
      },
      { generatedAt: "2026-12-15T00:00:00.000Z", sources: [source("ips-ecoles", "raw/schools")] },
    ];
    expect(latestSource(manifests, "contours-iris-")).toEqual({
      id: "contours-iris-2026",
      publisher: "IGN, Insee",
      licence: "Licence Ouverte 2.0",
      attribution: "IGN, Insee",
      page: "https://www.data.gouv.fr/datasets/contours-iris-r-2",
      key: "raw/2026",
      sha256: "a".repeat(64),
      fetched: "2026-12-14",
    });
  });

  it("passes over a run where the file could not be fetched", () => {
    const manifests = [
      {
        generatedAt: "2026-12-01T00:00:00.000Z",
        sources: [source("contours-iris-2026", "raw/ok")],
      },
      {
        generatedAt: "2026-12-14T00:00:00.000Z",
        sources: [source("contours-iris-2026", "raw/x", { files: [] })],
      },
    ];
    expect(latestSource(manifests, "contours-iris-").key).toBe("raw/ok");
  });

  it("says so when nothing was fetched", () => {
    expect(() => latestSource([], "contours-iris-")).toThrow(/no fetched file/);
    expect(() => latestSource([{ generatedAt: "x", sources: [] }], "contours-iris-")).toThrow(
      /contours-iris-/,
    );
  });
});

describe("serializeGeometry", () => {
  const ring = [
    [7, 43],
    [7.1, 43],
    [7.1, 43.1],
    [7, 43],
  ];
  const geometry = {
    place: "1",
    name: 'A "quoted" name',
    source: { id: "contours-iris-2026", key: "raw/x" },
    districts: [
      { code: "060880101", name: "One", type: "H", polygons: [[ring]] },
      { code: "060880102", name: "Two", type: "A", polygons: [[ring], [ring]] },
    ],
  };

  it("writes JSON that reads back the same", () => {
    expect(JSON.parse(serializeGeometry(geometry))).toEqual(geometry);
  });

  it("keeps a district on one line, so a changed district is a one-line diff", () => {
    const lines = serializeGeometry(geometry).split("\n");
    expect(lines.filter((line) => line.includes('"polygons"'))).toHaveLength(2);
    expect(lines[1]).toBe('  "place": "1",');
  });
});

describe("the list of districts the app imports", () => {
  it("is written like the list of outlines, under its own names", () => {
    const text = renderIndex(["2990440"], DISTRICT_INDEX);
    expect(text).toContain("// Written by scripts/build-districts.mjs");
    expect(text).toContain('import type { DistrictList } from "../districts";');
    expect(text).toContain('import d2990440 from "./2990440.json";');
    expect(text).toContain("export const DISTRICTS: DistrictList[] = [d2990440];");
    expect(renderIndex([], DISTRICT_INDEX)).toContain(
      "export const DISTRICTS: DistrictList[] = [];",
    );
  });
});

describe("INSEE", () => {
  it("knows a commune code, Corsica included", () => {
    expect(INSEE.test("06088")).toBe(true);
    expect(INSEE.test("2A004")).toBe(true);
    expect(INSEE.test("6088")).toBe(false);
    expect(INSEE.test("060880101")).toBe(false);
  });
});
