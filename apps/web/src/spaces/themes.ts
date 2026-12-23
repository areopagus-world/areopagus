// The looks a capsule can wear. A look is a name from this list and nothing else: no colour, font
// or code typed by a person ever reaches a page (ADR 0006).

/** The colours of one look. Every text colour must stay readable on `bg`: a test checks it. */
export interface Theme {
  /** The page behind everything. */
  bg: string;
  /** Main text. */
  ink: string;
  /** Secondary text: dates, hints, labels. */
  muted: string;
  /** The least important links, such as "report this page". */
  dim: string;
  /** Lights, marks and the one thing that should stand out. */
  accent: string;
  /** Thin lines between things. They carry no text. */
  line: string;
}

export const THEMES = {
  night: {
    bg: "#14110f",
    ink: "#f3efe6",
    muted: "#a39b8f",
    dim: "#8a8279",
    accent: "#ff4a1c",
    line: "#3a342e",
  },
  sea: {
    bg: "#0d2233",
    ink: "#eaf3f7",
    muted: "#9fb6c4",
    dim: "#7f9aab",
    accent: "#ffc247",
    line: "#2a4d68",
  },
  mandarin: {
    bg: "#ff5a1f",
    ink: "#14110f",
    muted: "#3b1404",
    dim: "#451803",
    accent: "#14110f",
    line: "#b8360a",
  },
} as const satisfies Record<string, Theme>;

export type ThemeId = keyof typeof THEMES;

export const THEME_IDS = Object.keys(THEMES) as ThemeId[];

/** The look of a capsule nobody has dressed, and of every page that is not a capsule. */
export const DEFAULT_THEME: ThemeId = "night";

/** A look by name. Anything that is not a name from the list is the default look. */
export function checkTheme(input: unknown): ThemeId {
  return typeof input === "string" && Object.hasOwn(THEMES, input)
    ? (input as ThemeId)
    : DEFAULT_THEME;
}

/**
 * The style rule that dresses a whole page in a look. Built only from the list above, so the
 * text of the rule never holds anything a person typed.
 */
export function themeCss(id: ThemeId): string {
  const theme: Theme = THEMES[id];
  return `:root{--bg:${theme.bg};--ink:${theme.ink};--muted:${theme.muted};--dim:${theme.dim};--accent:${theme.accent};--line:${theme.line}}`;
}

function luminance(hex: string): number {
  const channel = (at: number) => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** Contrast between two "#rrggbb" colours as WCAG counts it, from 1 (none) to 21. */
export function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}
