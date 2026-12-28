import { describe, expect, it } from "vitest";
import {
  checkCompanionAction,
  checkIntent,
  checkOutcome,
  INTENT_MAX,
  isOverdue,
  parseDue,
} from "./rules";

const now = new Date("2026-12-28T08:00:00Z");

describe("parseDue", () => {
  it("takes a real day later than today", () => {
    expect(parseDue("2026-12-29", now)).toBe("2026-12-29");
    expect(parseDue("2027-06-01", now)).toBe("2027-06-01");
    expect(parseDue("2036-12-01", now)).toBe("2036-12-01");
  });

  it("refuses today, the past, a day too far ahead and what is not a day", () => {
    for (const bad of [
      "2026-12-28",
      "2026-01-01",
      "2040-01-01",
      "2027-02-30",
      "2027-6-1",
      "01.06.2027",
      "",
      undefined,
      20270601,
    ]) {
      expect(parseDue(bad, now)).toBeUndefined();
    }
  });
});

describe("checkIntent", () => {
  it("keeps one line of text and the day", () => {
    expect(
      checkIntent(
        { body: "  Everyone in Riquier\n who wants to can bake bread. ", due: "2027-06-01" },
        now,
      ),
    ).toEqual({ body: "Everyone in Riquier who wants to can bake bread.", dueOn: "2027-06-01" });
  });

  it("cuts the text at its length", () => {
    const made = checkIntent({ body: "x".repeat(INTENT_MAX + 40), due: "2027-06-01" }, now);
    expect("body" in made && made.body.length).toBe(INTENT_MAX);
  });

  it("names what is missing", () => {
    expect(checkIntent({ body: "   ", due: "2027-06-01" }, now)).toEqual({
      problem: "intent-text",
    });
    expect(checkIntent({ body: "Bread", due: "yesterday" }, now)).toEqual({
      problem: "intent-date",
    });
  });
});

describe("checkOutcome and checkCompanionAction", () => {
  it("take their two words each and nothing else", () => {
    expect(checkOutcome("done")).toBe("done");
    expect(checkOutcome("left")).toBe("left");
    expect(checkCompanionAction("join")).toBe("join");
    expect(checkCompanionAction("leave")).toBe("leave");
    for (const other of ["", "Done", "failed", "delete", null, undefined, 1]) {
      expect(checkOutcome(other)).toBeUndefined();
      expect(checkCompanionAction(other)).toBeUndefined();
    }
  });
});

describe("isOverdue", () => {
  it("says so only after the day has passed", () => {
    expect(isOverdue("2026-12-27", now)).toBe(true);
    expect(isOverdue("2026-12-28", now)).toBe(false);
    expect(isOverdue("2027-06-01", now)).toBe(false);
  });
});
