import { describe, expect, it } from "vitest";
import { checkNote, checkWall, DEFAULT_WALL, mayWrite, NOTE_MAX, tellsOwner } from "./rules";

describe("checkWall", () => {
  it("takes the three settings and reads anything else as the default", () => {
    expect(checkWall("circle")).toBe("circle");
    expect(checkWall("capsules")).toBe("capsules");
    expect(checkWall("off")).toBe("off");
    for (const other of ["", "all", "everyone", null, undefined, 1]) {
      expect(checkWall(other)).toBe(DEFAULT_WALL);
    }
    expect(DEFAULT_WALL).toBe("circle");
  });
});

describe("mayWrite", () => {
  const visitor = { own: false, hasCapsule: true };

  it("lets nobody write on a wall that is off, the owner included", () => {
    expect(mayWrite({ ...visitor, setting: "off", tie: "circle" })).toBe(false);
    expect(mayWrite({ setting: "off", own: true, hasCapsule: true, tie: undefined })).toBe(false);
  });

  it("lets nobody write without a capsule", () => {
    for (const setting of ["circle", "capsules"] as const) {
      expect(mayWrite({ setting, own: false, hasCapsule: false, tie: undefined })).toBe(false);
    }
  });

  it("lets the owner write on their own wall while it is on", () => {
    for (const setting of ["circle", "capsules"] as const) {
      expect(mayWrite({ setting, own: true, hasCapsule: true, tie: undefined })).toBe(true);
    }
  });

  it("lets only the circle write on a wall kept for the circle", () => {
    expect(mayWrite({ ...visitor, setting: "circle", tie: "circle" })).toBe(true);
    for (const tie of ["none", "following", "follower", undefined] as const) {
      expect(mayWrite({ ...visitor, setting: "circle", tie })).toBe(false);
    }
  });

  it("lets anyone with a capsule write on an open wall", () => {
    for (const tie of ["none", "following", "follower", "circle"] as const) {
      expect(mayWrite({ ...visitor, setting: "capsules", tie })).toBe(true);
    }
  });
});

describe("checkNote", () => {
  it("trims the text, keeps its lines and cuts it at the limit", () => {
    expect(checkNote("  Bread on Saturday?\r\nLeave me two loaves.  ")).toBe(
      "Bread on Saturday?\nLeave me two loaves.",
    );
    expect(checkNote("x".repeat(NOTE_MAX + 50))).toHaveLength(NOTE_MAX);
  });

  it("answers an empty text for nothing, blanks or something that is not text", () => {
    for (const empty of ["", "   \n ", undefined, null, 7]) expect(checkNote(empty)).toBe("");
  });
});

describe("tellsOwner", () => {
  it("sends one e-mail for the first note by someone else since the owner looked", () => {
    expect(tellsOwner({ own: false, unseenByOthers: 1 })).toBe(true);
  });

  it("sends none for later notes, which wait on the wall", () => {
    expect(tellsOwner({ own: false, unseenByOthers: 2 })).toBe(false);
    expect(tellsOwner({ own: false, unseenByOthers: 11 })).toBe(false);
  });

  it("sends none when the owner writes on their own wall", () => {
    expect(tellsOwner({ own: true, unseenByOthers: 0 })).toBe(false);
    expect(tellsOwner({ own: true, unseenByOthers: 1 })).toBe(false);
  });
});
