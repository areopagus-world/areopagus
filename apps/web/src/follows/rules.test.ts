import { describe, expect, it } from "vitest";
import { checkFollowAction, followBack, tie } from "./rules";

describe("checkFollowAction", () => {
  it("takes the three things a form may ask for", () => {
    for (const action of ["follow", "unfollow", "remove"]) {
      expect(checkFollowAction(action)).toBe(action);
    }
  });

  it("takes nothing else", () => {
    for (const other of ["", "Follow", "block", "delete", undefined, null, 1]) {
      expect(checkFollowAction(other)).toBeUndefined();
    }
  });
});

describe("tie", () => {
  it("calls two capsules a circle only when each follows the other", () => {
    expect(tie(true, true)).toBe("circle");
    expect(tie(true, false)).toBe("following");
    expect(tie(false, true)).toBe("follower");
    expect(tie(false, false)).toBe("none");
  });
});

describe("followBack", () => {
  it("answers on the page the form was sent from", () => {
    expect(followBack("circle", "lucie")).toBe("/me/circle");
    expect(followBack(undefined, "lucie")).toBe("/lucie");
    expect(followBack("https://example.org", "lucie")).toBe("/lucie");
  });
});
