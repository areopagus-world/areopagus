import { describe, expect, it } from "vitest";
import {
  FRENCH_COMMUNES,
  readArguments,
  renderIndex,
  serializeBoundary,
} from "./boundary-files.mjs";

describe("readArguments", () => {
  it("reads the place, the commune and a local file", () => {
    expect(readArguments(["--place", "2990440", "--insee", "06088"])).toEqual({
      place: "2990440",
      insee: "06088",
    });
    expect(readArguments(["--insee", "2A004", "--file", "a.geojson", "--place", "1"])).toEqual({
      place: "1",
      insee: "2A004",
      file: "a.geojson",
    });
  });

  it("says what is wrong", () => {
    expect(() => readArguments(["--insee", "06088"])).toThrow(/--place/);
    expect(() => readArguments(["--place", "2990440"])).toThrow(/--insee/);
    expect(() => readArguments(["--place", "2990440", "--insee", "6088"])).toThrow(/--insee/);
    expect(() => readArguments(["--place", "nice", "--insee", "06088"])).toThrow(/--place/);
    expect(() => readArguments(["--place", "--insee", "06088"])).toThrow(/needs a value/);
    expect(() => readArguments(["--town", "Nice"])).toThrow(/unknown option --town/);
  });
});

describe("FRENCH_COMMUNES", () => {
  it("asks the national geography API for the outline of one commune", () => {
    expect(FRENCH_COMMUNES.url("06088")).toBe(
      "https://geo.api.gouv.fr/communes/06088?format=geojson&geometry=contour",
    );
  });
});

describe("serializeBoundary", () => {
  const boundary = {
    place: "1",
    name: 'A "quoted" name',
    polygons: [
      [
        [
          [7, 0],
          [8, 0],
          [8, 1],
          [7, 0],
        ],
        [
          [7.5, 0.2],
          [7.6, 0.2],
          [7.6, 0.3],
          [7.5, 0.2],
        ],
      ],
      [
        [
          [9, 0],
          [10, 0],
          [10, 1],
          [9, 0],
        ],
      ],
    ],
  };

  it("writes JSON that reads back the same", () => {
    expect(JSON.parse(serializeBoundary(boundary))).toEqual(boundary);
  });

  it("keeps a ring on one line, so a changed outline is a short diff", () => {
    const lines = serializeBoundary(boundary).split("\n");
    expect(lines.filter((line) => line.includes("[[")).length).toBe(3);
    expect(lines[1]).toBe('  "place": "1",');
  });
});

describe("renderIndex", () => {
  it("lists nothing when there are no files", () => {
    const text = renderIndex([]);
    expect(text).toContain("export const BOUNDARIES: Boundary[] = [];");
    expect(text).not.toContain(".json");
  });

  it("imports every file once, smallest id first", () => {
    const text = renderIndex(["2990440", "123", "2990440"]);
    expect(text.indexOf('import b123 from "./123.json";')).toBeGreaterThan(-1);
    expect(text.indexOf("b123")).toBeLessThan(text.indexOf("b2990440"));
    expect(text).toContain("export const BOUNDARIES: Boundary[] = [b123, b2990440];");
    expect(text.match(/2990440\.json/g)).toHaveLength(1);
  });

  it("refuses a file name that is not a place id", () => {
    expect(() => renderIndex(["../../etc"])).toThrow(/not a place id/);
  });
});
