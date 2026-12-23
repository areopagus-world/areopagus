import { describe, expect, it } from "vitest";
import { checkTheme, contrast, DEFAULT_THEME, THEME_IDS, themeCss, THEMES } from "./themes";

describe("the looks of a capsule", () => {
  it("keep every text colour readable on the page, in every look", () => {
    for (const id of THEME_IDS) {
      const theme = THEMES[id];
      for (const role of ["ink", "muted", "dim", "accent"] as const) {
        expect(contrast(theme[role], theme.bg), `${id} ${role}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("hold nothing but plain six-digit colours", () => {
    for (const id of THEME_IDS) {
      for (const colour of Object.values(THEMES[id])) expect(colour).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it("leave the look of the site as it was for a capsule nobody has dressed", () => {
    expect(DEFAULT_THEME).toBe("night");
    expect(THEMES.night.bg).toBe("#14110f");
    expect(THEMES.night.ink).toBe("#f3efe6");
    expect(THEMES.night.accent).toBe("#ff4a1c");
  });
});

describe("checkTheme", () => {
  it("takes a name from the list", () => {
    for (const id of THEME_IDS) expect(checkTheme(id)).toBe(id);
  });

  it("answers the default look for anything else", () => {
    for (const bad of [
      "",
      "Sea",
      "toString",
      "__proto__",
      "red;}body{display:none",
      "</style><script>",
      7,
      null,
      undefined,
    ]) {
      expect(checkTheme(bad)).toBe(DEFAULT_THEME);
    }
  });
});

describe("themeCss", () => {
  it("writes one rule made of the six colours of the look", () => {
    expect(themeCss("sea")).toBe(
      ":root{--bg:#0d2233;--ink:#eaf3f7;--muted:#9fb6c4;--dim:#7f9aab;--accent:#ffc247;--line:#2a4d68}",
    );
  });

  it("never holds anything that could close the style element or open another rule", () => {
    for (const id of THEME_IDS) {
      expect(themeCss(id)).toMatch(/^:root\{(--[a-z]+:#[0-9a-f]{6};?){6}\}$/);
    }
  });
});

describe("contrast", () => {
  it("counts as WCAG does", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#000000")).toBeCloseTo(21, 5);
    expect(contrast("#777777", "#777777")).toBe(1);
  });
});
