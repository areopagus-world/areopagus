// Following and the circle. A capsule follows another one-sidedly; when two follow each other they
// are in each other's circle. People are never counted or ranked by it (ADR 0003, ADR 0016).

/** How many capsules one capsule may follow. Far above what a person keeps up with by hand. */
export const FOLLOW_MAX = 500;
/** How many of a capsule's circle its public page shows, the latest first. */
export const CIRCLE_SHOWN = 12;
/** How long a list on the page of one's own circle may get before it is cut. */
export const CIRCLE_LIST_MAX = 200;

export type FollowAction = "follow" | "unfollow" | "remove";

/**
 * What a form asks for: to follow a capsule, to stop following it, or to remove a capsule from
 * those that follow one's own. Anything else is nothing.
 */
export function checkFollowAction(input: unknown): FollowAction | undefined {
  return input === "follow" || input === "unfollow" || input === "remove" ? input : undefined;
}

/** How two capsules stand to each other, seen from the first. */
export type Tie = "none" | "following" | "follower" | "circle";

export function tie(iFollow: boolean, followsMe: boolean): Tie {
  if (iFollow && followsMe) return "circle";
  if (iFollow) return "following";
  return followsMe ? "follower" : "none";
}

/**
 * Where a follow form answers: the page of one's own circle when it was sent from there, the page
 * of the capsule in question otherwise. The handle has been checked before it gets here.
 */
export function followBack(from: unknown, handle: string): string {
  return from === "circle" ? "/me/circle" : `/${handle}`;
}
