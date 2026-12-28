// What the download of one's own data holds, and what it leaves out on purpose.

export const EXPORT_FORMAT = "areopagus-export";
export const EXPORT_VERSION = 1;

/**
 * Every table that holds something about a person, and the part of the download it goes to.
 * A new table that refers to a person must be added here or to LEFT_OUT: a test reads the
 * migrations and refuses one that is in neither.
 */
export const EXPORTED: Record<string, string> = {
  users: "account",
  spaces: "capsule",
  spiral_titles: "capsule.spiralTitles",
  space_portraits: "capsule.portrait",
  follows: "follows",
  wall_notes: "wall",
  intents: "intents",
  intent_companions: "intentCompanions",
  passkeys: "passkeys",
  events: "chronology",
  event_links: "chronologyLinks",
  communities: "communities",
  community_members: "communities",
  questions: "questions",
  answers: "answers",
  snapshots: "snapshots",
  reports: "reports",
};

/** Tables that refer to a person but are not in the download, with the reason. */
export const LEFT_OUT: Record<string, string> = {
  login_tokens: "one-time sign-in links: a hash of a secret, kept a day at most",
  sessions: "sign-in sessions: a hash of a secret, gone when they expire",
  webauthn_challenges: "passkey challenges: kept a few minutes while a passkey is used",
  "reports.ip_hash": "a hash of the network address a report came from, kept against abuse",
  "reports.decided_by, reports.note": "who among the moderators decided a report, and their note",
};

/**
 * The name of the downloaded file: the address of the capsule, or "account" without one, and the
 * day. Only letters, digits and dashes, so that no system mangles it.
 */
export function exportFileName(handle: string | undefined, day: Date): string {
  const who = (handle ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return `areopagus-${who || "account"}-${day.toISOString().slice(0, 10)}.json`;
}

/**
 * Tables named in the migrations that refer to a person: created with a reference to users or
 * spaces, or given such a column later. Comments are ignored.
 */
export function tablesReferringToPeople(sql: string): string[] {
  const text = sql.replace(/--[^\n]*/g, "");
  const found = new Set<string>();
  const create = /create table (\w+)\s*\(([\s\S]*?)\n\);/gi;
  for (const match of text.matchAll(create)) {
    if (/references (users|spaces)\b/i.test(match[2] ?? "")) found.add(match[1] ?? "");
  }
  const alter = /alter table (\w+)\s+add column[^;]*references (users|spaces)\b/gi;
  for (const match of text.matchAll(alter)) found.add(match[1] ?? "");
  found.delete("");
  return [...found].sort();
}

/**
 * Whether what the person typed confirms the deletion: the address of their capsule, or their
 * e-mail address when they have no capsule. Case and surrounding spaces do not matter; a leading
 * "@" or the site's name before the address are accepted, since people copy it from their page.
 */
export function confirmsDeletion(
  typed: unknown,
  person: { handle: string | undefined; email: string },
): boolean {
  if (typeof typed !== "string") return false;
  const clean = typed.trim().toLowerCase();
  if (clean === "") return false;
  if (person.handle) {
    const bare = clean.replace(/^(https?:\/\/)?(www\.)?areopagus\.world\//, "").replace(/^@/, "");
    return bare === person.handle.toLowerCase();
  }
  return clean === person.email.toLowerCase();
}
