import { describe, expect, it } from "vitest";
import {
  areaKm2,
  boundaryFor,
  bounds,
  checkBoundary,
  covers,
  fitFrame,
  MAX_POINTS,
  outlinePath,
  pointCount,
  polygonsFromGeoJson,
  ringsPath,
  type Boundary,
  type Polygon,
} from "./boundary";
import { BOUNDARIES } from "./boundaries";

// One degree of longitude by one of latitude on the equator, with a hole in the middle.
const SQUARE: Polygon = [
  [
    [7, 0],
    [8, 0],
    [8, 1],
    [7, 1],
    [7, 0],
  ],
  [
    [7.4, 0.4],
    [7.6, 0.4],
    [7.6, 0.6],
    [7.4, 0.6],
    [7.4, 0.4],
  ],
];

const boundary = (polygons: Polygon[] = [SQUARE]): Boundary => ({
  place: "1",
  name: "Square",
  code: "00001",
  publisher: "Test",
  licence: "ODbL 1.0",
  attribution: "Test outlines",
  page: "https://example.org/outlines",
  url: "https://example.org/outlines/00001",
  fetched: "2026-12-14",
  sha256: "0".repeat(64),
  polygons,
});

describe("polygonsFromGeoJson", () => {
  it("reads a polygon feature, closes an open ring and keeps six decimals", () => {
    const polygons = polygonsFromGeoJson({
      type: "Feature",
      properties: { nom: "Somewhere" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [7.12345678, 43.5, 12],
            [7.2, 43.5],
            [7.2, 43.6],
          ],
        ],
      },
    });
    expect(polygons).toEqual([
      [
        [
          [7.123457, 43.5],
          [7.2, 43.5],
          [7.2, 43.6],
          [7.123457, 43.5],
        ],
      ],
    ]);
  });

  it("reads a bare multipolygon", () => {
    const polygons = polygonsFromGeoJson({ type: "MultiPolygon", coordinates: [SQUARE, SQUARE] });
    expect(polygons).toHaveLength(2);
    expect(polygons[1]).toEqual(SQUARE);
  });

  it("refuses what is not an outline", () => {
    expect(() => polygonsFromGeoJson({ type: "Point", coordinates: [7, 43] })).toThrow(/polygon/);
    expect(() => polygonsFromGeoJson({ message: "Not Found" })).toThrow(/polygon/);
    expect(() =>
      polygonsFromGeoJson({
        type: "Polygon",
        coordinates: [
          [
            [7, 43],
            [7, 143],
            [8, 43],
          ],
        ],
      }),
    ).toThrow(/point 2/);
    expect(() =>
      polygonsFromGeoJson({
        type: "Polygon",
        coordinates: [
          [
            [7, 43],
            [8, 43],
          ],
        ],
      }),
    ).toThrow(/corners/);
  });
});

describe("checkBoundary", () => {
  it("finds nothing wrong with a whole file", () => {
    expect(checkBoundary(boundary())).toEqual([]);
  });

  it("names what is missing", () => {
    const problems = checkBoundary({
      ...boundary(),
      place: "nice",
      licence: " ",
      url: "http://example.org",
      fetched: "yesterday",
      sha256: "abc",
    });
    expect(problems).toEqual([
      "place: not a place id",
      "licence is missing",
      "url: must be an https address",
      "fetched: not a day",
      "sha256: not a SHA-256 in hex",
    ]);
  });

  it("refuses an open ring, no polygons and an outline too heavy for the app", () => {
    const open = (SQUARE[0] as number[][]).slice(0, -1);
    expect(checkBoundary(boundary([[open]]))).toEqual(["polygon 1, ring 1: not closed"]);
    expect(checkBoundary(boundary([]))).toEqual(["no polygons"]);
    expect(checkBoundary(null)).toContain("no polygons");
    const heavy = Array.from({ length: MAX_POINTS }, (_, i) => [7 + i / 1e5, i % 2]);
    const first = heavy[0] as number[];
    expect(checkBoundary(boundary([[[...heavy, first]]]))).toEqual([
      `${MAX_POINTS + 1} points: more than ${MAX_POINTS}`,
    ]);
  });
});

describe("covers", () => {
  it("tells inside from outside, and a hole is outside", () => {
    const square = boundary();
    expect(covers(square, 7.1, 0.1)).toBe(true);
    expect(covers(square, 7.5, 0.5)).toBe(false);
    expect(covers(square, 8.1, 0.5)).toBe(false);
    expect(covers(square, 7.5, -0.1)).toBe(false);
  });
});

describe("boundaryFor", () => {
  it("gives the outline of a place that lies inside it", () => {
    const square = boundary();
    expect(boundaryFor([square], { id: "1", lon: 7.1, lat: 0.1 })).toBe(square);
  });

  it("gives nothing for another place, or for an outline filed under the wrong place", () => {
    const square = boundary();
    expect(boundaryFor([square], { id: "2", lon: 7.1, lat: 0.1 })).toBeUndefined();
    expect(boundaryFor([square], { id: "1", lon: 2.35, lat: 48.85 })).toBeUndefined();
    expect(boundaryFor([], { id: "1", lon: 7.1, lat: 0.1 })).toBeUndefined();
  });
});

describe("areaKm2", () => {
  it("measures a degree square on the equator, less its hole", () => {
    // R² · Δλ · (sin φ2 − sin φ1) with R = 6371.0088 km.
    const band = (west: number, east: number, south: number, north: number) =>
      6371.0088 ** 2 *
      (((east - west) * Math.PI) / 180) *
      (Math.sin((north * Math.PI) / 180) - Math.sin((south * Math.PI) / 180));
    const whole = areaKm2(boundary([[SQUARE[0] as number[][]]]));
    expect(whole).toBeCloseTo(band(7, 8, 0, 1), 3);
    expect(whole).toBeGreaterThan(12300);
    expect(areaKm2(boundary())).toBeCloseTo(band(7, 8, 0, 1) - band(7.4, 7.6, 0.4, 0.6), 3);
  });

  it("does not depend on the direction a ring is drawn in", () => {
    const outer = SQUARE[0] as number[][];
    expect(areaKm2(boundary([[[...outer].reverse()]]))).toBeCloseTo(
      areaKm2(boundary([[outer]])),
      6,
    );
  });
});

describe("bounds and pointCount", () => {
  it("frame the outline and count its points", () => {
    expect(bounds(boundary())).toEqual({ west: 7, south: 0, east: 8, north: 1 });
    expect(pointCount(boundary())).toBe(10);
  });
});

describe("outlinePath", () => {
  it("fits the frame with north up and leaves the padding free", () => {
    const { d, width, height } = outlinePath(boundary([[SQUARE[0] as number[][]]]), {
      width: 120,
      maxHeight: 400,
      pad: 10,
    });
    expect(width).toBe(120);
    // A degree of latitude is as long as a degree of longitude on the equator: a square.
    expect(height).toBe(120);
    // South-west corner first: left and at the bottom.
    expect(d).toBe("M10,110l100,0 0-100-100,0z");
  });

  it("is limited by the height when the place is tall", () => {
    const tall: Polygon = [
      [
        [7, 0],
        [7.5, 0],
        [7.5, 2],
        [7, 2],
        [7, 0],
      ],
    ];
    const { width, height } = outlinePath(boundary([tall]), { width: 300, maxHeight: 200 });
    expect(height).toBe(200);
    expect(width).toBe(50);
  });

  it("shortens longitudes away from the equator", () => {
    const north: Polygon = [
      [
        [7, 60],
        [8, 60],
        [8, 61],
        [7, 61],
        [7, 60],
      ],
    ];
    const { width, height } = outlinePath(boundary([north]), { width: 100, maxHeight: 1000 });
    expect(width).toBe(100);
    expect(height / width).toBeCloseTo(1 / Math.cos((60.5 * Math.PI) / 180), 1);
  });

  it("drops points too close to tell apart and rings that vanish", () => {
    const fussy: Polygon = [
      [
        [7, 0],
        [7.0001, 0],
        [7.0002, 0],
        [8, 0],
        [8, 1],
        [7, 1],
        [7, 0],
      ],
      [
        [7.5, 0.5],
        [7.5001, 0.5],
        [7.5001, 0.5001],
        [7.5, 0.5],
      ],
    ];
    expect(outlinePath(boundary([fussy]), { width: 100, maxHeight: 100 }).d).toBe(
      "M0,100l100,0 0-100-100,0z",
    );
  });
});

describe("ringsPath", () => {
  it("writes every ring as a start and the shortest steps SVG allows", () => {
    const fit = fitFrame(
      { west: 0, south: 0, east: 0.001, north: 0.001 },
      { width: 10, maxHeight: 10 },
    );
    const ring = [
      [0, 0],
      [0.00005, 0.00005],
      [0.00017, 0],
      [0.0001, 0.001],
      [0, 0],
    ];
    // Starts at the bottom left; half a unit right and up, 1.2 right and half down, then to the top.
    expect(ringsPath([[ring], [ring]], fit)).toBe(
      "M0,10l.5-.5 1.2,.5-.7-10zM0,10l.5-.5 1.2,.5-.7-10z",
    );
  });

  it("puts two layers of one place on each other when they share its frame", () => {
    const frame = { west: 7, south: 0, east: 8, north: 1 };
    const fit = fitFrame(frame, { width: 100, maxHeight: 100 });
    expect(fit.point(7, 1)).toEqual([0, 0]);
    expect(fit.point(8, 0)).toEqual([100, 100]);
    expect(fit.point(7.5, 0.5)).toEqual([50, 50]);
  });
});

describe("the outlines kept with the app", () => {
  it("are whole, and each place has one", () => {
    const places = BOUNDARIES.map((b) => b.place);
    expect(new Set(places).size).toBe(places.length);
    for (const b of BOUNDARIES) {
      expect(checkBoundary(b), `${b.place} ${b.name}`).toEqual([]);
      expect(areaKm2(b), `${b.place} ${b.name}`).toBeGreaterThan(0.01);
    }
  });
});
