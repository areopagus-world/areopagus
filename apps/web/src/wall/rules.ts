import type { Tie } from "../follows/rules";
import { cleanText } from "../spaces/rules";

// The wall of a capsule: short notes people leave on its page. The owner decides who may write
// (ADR 0017). A note is plain text, shown as written, never as markup.

export const NOTE_MAX = 500;
/** How many notes a public page shows, the latest first. */
export const WALL_SHOWN = 20;
/** How many notes one capsule may leave in a day, on all walls together and on one wall. */
export const NOTES_PER_DAY = 30;
export const NOTES_PER_WALL_PER_DAY = 10;

export const WALL_SETTINGS = ["circle", "capsules", "off"] as const;
/** Who may write on a wall: the owner's circle, anyone with a capsule, or nobody. */
export type WallSetting = (typeof WALL_SETTINGS)[number];
/** A wall nobody has set is open to the owner's circle: alive, and closed to strangers. */
export const DEFAULT_WALL: WallSetting = "circle";

export function checkWall(input: unknown): WallSetting {
  return WALL_SETTINGS.includes(input as WallSetting) ? (input as WallSetting) : DEFAULT_WALL;
}

/**
 * Whether the person looking at a wall may write on it. The owner writes on their own wall as
 * long as it is on; a wall that is off takes nothing from anyone.
 */
export function mayWrite(wall: {
  setting: WallSetting;
  /** The visitor owns this wall. */
  own: boolean;
  /** The visitor has a capsule of their own. */
  hasCapsule: boolean;
  /** How the visitor's capsule and the wall's capsule stand to each other. */
  tie: Tie | undefined;
}): boolean {
  if (wall.setting === "off" || !wall.hasCapsule) return false;
  if (wall.own || wall.setting === "capsules") return true;
  return wall.tie === "circle";
}

/** The text of a note, cleaned; empty when there is nothing to post. */
export function checkNote(input: unknown): string {
  return cleanText(input, NOTE_MAX, true);
}

/**
 * Whether the owner of a wall gets an e-mail about a note that was just written. Only the first
 * note by someone else since the owner last opened the wall sends one: later notes wait on the
 * wall, so a busy wall cannot fill a mailbox.
 */
export function tellsOwner(note: { own: boolean; unseenByOthers: number }): boolean {
  return !note.own && note.unseenByOthers === 1;
}
