import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BOUNDARIES } from "./boundaries";
import { fitFrame, PLACE_FRAME, type Boundary } from "./boundary";
import {
  checkDistrictGeometry,
  districtList,
  districtPoints,
  districtsFor,
  districtsFromRows,
  districtsPicture,
  strays,
  type DistrictGeometry,
} from "./districts";
import { DISTRICTS } from "./districts/index";

const square = (west: number, south: number, size = 0.5) => ({
  type: "Polygon",
  coordinates: [
    [
      [west, south],
      [west + size, south],
      [west + size, south + size],
      [west, south + size],
      [west, south],
    ],
  ],
});

const row = (code: string, name: string, west: number, south: number, over = {}) => ({
  commune: "06088",
  code,
  name,
  type: "H",
  geometry: square(west, south),
  ...over,
});

const ROWS = [
  row("060880102", "East & <Port>", 7.5, 0),
  row("060880101", "West", 7, 0),
  row("060110000", "Another commune", 7, 0, { commune: "06011" }),
];

const source = {
  id: "contours-iris-2026",
  publisher: "IGN, Insee",
  licence: "Licence Ouverte 2.0",
  attribution: "IGN, Insee, Contours... IRIS®, édition 2026",
  page: "https://www.data.gouv.fr/datasets/contours-iris-r-2",
  key: `raw/contours-iris-2026/${"a".repeat(12)}-contours_iris.parquet`,
  sha256: "a".repeat(64),
  fetched: "2026-12-14",
};

const geometry = (): DistrictGeometry => ({
  place: "1",
  name: "Town",
  code: "06088",
  source,
  districts: districtsFromRows(ROWS, "06088"),
});

const outline: Boundary = {
  place: "1",
  name: "Town",
  code: "06088",
  publisher: "Test",
  licence: "ODbL 1.0",
  attribution: "Test outlines",
  page: "https://example.org/outlines",
  url: "https://example.org/outlines/06088",
  fetched: "2026-12-14",
  sha256: "0".repeat(64),
  polygons: [
    [
      [
        [7, 0],
        [8, 0],
        [8, 0.5],
        [7, 0.5],
        [7, 0],
      ],
    ],
  ],
};

describe("districtsFromRows", () => {
  it("keeps the districts of the commune asked for, smallest code first", () => {
    const districts = districtsFromRows(ROWS, "06088");
    expect(districts.map((d) => d.code)).toEqual(["060880101", "060880102"]);
    expect(districts[0]).toMatchObject({ name: "West", type: "H" });
    expect(districts[0]?.polygons[0]?.[0]).toHaveLength(5);
  });

  it("keeps five decimals, about a metre", () => {
    const fine = row("060880101", "West", 7.123456789, 0.000004);
    expect(districtsFromRows([fine], "06088")[0]?.polygons[0]?.[0]?.[0]).toEqual([7.12346, 0]);
  });

  it("refuses a code of another commune, a district without a name, one that comes twice", () => {
    expect(() => districtsFromRows([row("060110101", "Stray", 7, 0)], "06088")).toThrow(
      /not the code of a district of 06088/,
    );
    expect(() => districtsFromRows([row("060880101", " ", 7, 0)], "06088")).toThrow(/no name/);
    expect(() => districtsFromRows([ROWS[1], ROWS[1]], "06088")).toThrow(/comes twice/);
  });

  it("names the district whose shape cannot be read, and says so when there is none at all", () => {
    const broken = row("060880101", "West", 7, 0, {
      geometry: { type: "Point", coordinates: [7, 0] },
    });
    expect(() => districtsFromRows([broken], "06088")).toThrow(/district 060880101: not a GeoJSON/);
    expect(() => districtsFromRows(ROWS, "75056")).toThrow(/no district of 75056/);
  });
});

describe("checkDistrictGeometry", () => {
  it("finds nothing wrong with a whole file", () => {
    expect(checkDistrictGeometry(geometry())).toEqual([]);
    expect(districtPoints(geometry())).toBe(10);
  });

  it("names what is missing", () => {
    const g = geometry();
    const problems = checkDistrictGeometry({
      ...g,
      place: "nice",
      source: { ...source, key: "elsewhere/file", sha256: "abc", licence: "" },
      districts: [g.districts[1], { ...g.districts[0], name: "" }, g.districts[0]],
    });
    expect(problems).toEqual([
      "place: not a place id",
      "source: licence is missing",
      "source: key is not in the raw layer",
      "source: sha256 is not one",
      "060880101: out of order",
      "060880101: name is missing",
      "060880101: comes twice",
    ]);
  });

  it("refuses a file without districts and a district of another commune", () => {
    expect(checkDistrictGeometry({ ...geometry(), districts: [] })).toEqual(["no districts"]);
    expect(checkDistrictGeometry({ ...geometry(), code: "06011" })).toEqual([
      "060880101: not the code of a district of 06011",
      "060880102: not the code of a district of 06011",
    ]);
  });
});

describe("strays", () => {
  it("finds no district outside the place it belongs to", () => {
    expect(strays(geometry(), outline)).toEqual([]);
  });

  it("names the districts that lie somewhere else", () => {
    const moved = {
      ...outline,
      polygons: [
        [
          [
            [2, 48],
            [3, 48],
            [3, 49],
            [2, 49],
            [2, 48],
          ],
        ],
      ],
    };
    expect(strays(geometry(), moved)).toEqual(["060880101", "060880102"]);
  });
});

describe("districtsPicture", () => {
  it("draws every district on the frame of the outline, the outline over them", () => {
    const { svg, width, height } = districtsPicture(geometry(), outline);
    const fit = fitFrame({ west: 7, south: 0, east: 8, north: 0.5 }, PLACE_FRAME);
    expect([width, height]).toEqual([fit.width, fit.height]);
    expect(svg).toContain(`viewBox="0 0 ${width} ${height}"`);
    expect(svg.match(/<path id="d0608801\d\d"/g)).toHaveLength(2);
    // The west district starts where the outline starts: its south-west corner.
    const [x, y] = fit.point(7, 0);
    expect(svg).toContain(`<path id="d060880101" d="M${x},${y}l`);
    expect(svg.indexOf('fill="none"')).toBeGreaterThan(svg.indexOf("d060880102"));
    expect(svg.endsWith("</svg>\n")).toBe(true);
  });

  it("writes a name safely into the file", () => {
    expect(districtsPicture(geometry(), outline).svg).toContain(
      "<title>East &amp; &lt;Port&gt;</title>",
    );
  });
});

describe("districtList", () => {
  it("keeps the names and leaves the shapes behind", () => {
    const list = districtList(geometry(), { width: 560, height: 280 }, "b".repeat(64));
    expect(list.districts).toEqual([
      { code: "060880101", name: "West", type: "H" },
      { code: "060880102", name: "East & <Port>", type: "H" },
    ]);
    expect(list.picture).toEqual({ width: 560, height: 280, sha256: "b".repeat(64) });
    expect(JSON.stringify(list)).not.toContain("polygons");
    expect(districtsFor([list], "1")).toBe(list);
    expect(districtsFor([list], "2")).toBeUndefined();
  });
});

describe("the districts kept with the app", () => {
  const app = join(__dirname, "..", "..");

  it("are drawn from the shapes kept beside the app: run pnpm districts --redraw after a change", () => {
    for (const list of DISTRICTS) {
      const at = `place ${list.place}`;
      const shapes = JSON.parse(
        readFileSync(join(app, "data", "districts", `${list.place}.json`), "utf8"),
      ) as DistrictGeometry;
      expect(checkDistrictGeometry(shapes), at).toEqual([]);
      const boundary = BOUNDARIES.find((b) => b.place === list.place);
      expect(boundary, `${at}: no outline`).toBeDefined();
      if (!boundary) continue;
      expect(strays(shapes, boundary), at).toEqual([]);
      const picture = districtsPicture(shapes, boundary);
      const file = readFileSync(
        join(app, "public", "map", "districts", `${list.place}.svg`),
        "utf8",
      );
      expect(file === picture.svg, `${at}: the picture is not the one the code draws`).toBe(true);
      const hash = createHash("sha256").update(file).digest("hex");
      expect(list, at).toEqual(districtList(shapes, picture, hash));
    }
  });

  it("list each place once", () => {
    const places = DISTRICTS.map((list) => list.place);
    expect(new Set(places).size).toBe(places.length);
  });
});
