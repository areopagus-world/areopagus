import { cleanText } from "../spaces/rules";

// The intent of a capsule: one line and a day. What a person wants to change in their place, and
// by when. It is written once and never rewritten, so that those who stand with it stand with
// the words they read; it is closed as done or as left, and a new one may follow (ADR 0018).

export const INTENT_MAX = 200;
export const OUTCOME_NOTE_MAX = 300;
/** An intent looks ahead, but not past what a person can answer for. */
export const INTENT_YEARS_AHEAD = 10;
/** How many closed intents a capsule page shows under the open one. */
export const PAST_INTENTS_SHOWN = 5;
/** How many steps towards an intent a capsule page shows, the latest first. */
export const STEPS_SHOWN = 5;
/** How many of those who stand with an intent a page shows as faces. */
export const COMPANIONS_SHOWN = 12;
/** How many open intents the page of a place shows. */
export const PLACE_INTENTS_SHOWN = 20;
/** How many intents one capsule may stand with. */
export const COMPANION_MAX = 50;

export type IntentProblem = "intent-text" | "intent-date" | "intent-open";

export interface IntentInput {
  body: string;
  /** The day by which, as YYYY-MM-DD. */
  dueOn: string;
}

const DAY = 24 * 60 * 60 * 1000;

/**
 * Reads the day by which an intent is to come true: a real day written as YYYY-MM-DD, later than
 * today and no further than ten years ahead.
 */
export function parseDue(input: unknown, now: Date = new Date()): string | undefined {
  if (typeof input !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input)) return undefined;
  const day = new Date(`${input}T00:00:00Z`);
  if (Number.isNaN(day.getTime()) || day.toISOString().slice(0, 10) !== input) return undefined;
  const today = now.toISOString().slice(0, 10);
  if (input <= today) return undefined;
  if (day.getTime() > now.getTime() + INTENT_YEARS_AHEAD * 366 * DAY) return undefined;
  return input;
}

export function checkIntent(
  fields: { body: unknown; due: unknown },
  now: Date = new Date(),
): IntentInput | { problem: IntentProblem } {
  const body = cleanText(fields.body, INTENT_MAX);
  if (!body) return { problem: "intent-text" };
  const dueOn = parseDue(fields.due, now);
  if (!dueOn) return { problem: "intent-date" };
  return { body, dueOn };
}

export type Outcome = "done" | "left";

/** How an intent ends: it came true, or its person let it go. Anything else is no ending. */
export function checkOutcome(input: unknown): Outcome | undefined {
  return input === "done" || input === "left" ? input : undefined;
}

export type CompanionAction = "join" | "leave";

export function checkCompanionAction(input: unknown): CompanionAction | undefined {
  return input === "join" || input === "leave" ? input : undefined;
}

/** Whether the day of an open intent has passed. The page says so; nothing closes by itself. */
export function isOverdue(dueOn: string, now: Date = new Date()): boolean {
  return dueOn < now.toISOString().slice(0, 10);
}
