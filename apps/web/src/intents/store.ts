import { getPool } from "@/db/pool";
import type { Person } from "@/follows/store";
import {
  COMPANION_MAX,
  COMPANIONS_SHOWN,
  PAST_INTENTS_SHOWN,
  PLACE_INTENTS_SHOWN,
  STEPS_SHOWN,
  type IntentInput,
  type Outcome,
} from "./rules";

export interface Intent {
  id: string;
  body: string;
  /** The day by which, as YYYY-MM-DD. */
  dueOn: string;
  /** The day it was written, as YYYY-MM-DD. */
  writtenOn: string;
  /** The place it is about: where the capsule was when it was written. */
  place: { id: string; name: string } | null;
  outcome: Outcome | null;
  outcomeNote: string;
  closedOn: string | null;
}

export interface Step {
  id: string;
  happenedOn: string;
  title: string;
}

const INTENT = `i.id, i.body, to_char(i.due_on, 'YYYY-MM-DD') as "dueOn",
  to_char(i.created_at at time zone 'UTC', 'YYYY-MM-DD') as "writtenOn",
  case when pl.id is null then null else json_build_object('id', pl.id::text, 'name', pl.name) end as place,
  i.outcome, i.outcome_note as "outcomeNote",
  to_char(i.closed_at at time zone 'UTC', 'YYYY-MM-DD') as "closedOn"`;
const PERSON = `s.handle, s.name, s.tagline,
  (select floor(extract(epoch from p.updated_at) * 1000)::bigint::text
   from space_portraits p where p.space_id = s.id) as portrait`;

/** The open intent of the person's own capsule. */
export async function ownIntent(userId: string): Promise<Intent | undefined> {
  const { rows } = await getPool().query<Intent>(
    `select ${INTENT} from intents i
     join spaces o on o.id = i.space_id left join places pl on pl.id = i.place_id
     where o.user_id = $1 and i.closed_at is null`,
    [userId],
  );
  return rows[0];
}

/** The closed intents of the person's own capsule, hidden ones included, the latest first. */
export async function ownPastIntents(userId: string): Promise<Intent[]> {
  const { rows } = await getPool().query<Intent>(
    `select ${INTENT} from intents i
     join spaces o on o.id = i.space_id left join places pl on pl.id = i.place_id
     where o.user_id = $1 and i.closed_at is not null
     order by i.closed_at desc limit 50`,
    [userId],
  );
  return rows;
}

/** Removes one of the person's own intents for good. Its steps stay in the chronology. */
export async function removeIntent(userId: string, id: string): Promise<void> {
  await getPool().query(
    "delete from intents i using spaces o where o.id = i.space_id and o.user_id = $1 and i.id = $2",
    [userId, id],
  );
}

export interface CapsuleIntents {
  /** The open intent, unless a moderator has hidden it. */
  open: Intent | undefined;
  /** Public entries of the chronology marked as steps towards it, the latest first. */
  steps: Step[];
  /** Those who stand with it, the latest first. */
  companions: Person[];
  /** Intents that were closed, the latest first. */
  past: Intent[];
}

/** Everything about intents that the public page of a capsule shows. */
export async function intentsOf(handle: string): Promise<CapsuleIntents> {
  const pool = getPool();
  const { rows } = await pool.query<Intent>(
    `select ${INTENT} from intents i
     join spaces o on o.id = i.space_id left join places pl on pl.id = i.place_id
     where o.handle = $1 and i.hidden_at is null
     order by (i.closed_at is null) desc, i.closed_at desc limit $2`,
    [handle, PAST_INTENTS_SHOWN + 1],
  );
  const open = rows.find((intent) => intent.outcome === null);
  const past = rows.filter((intent) => intent.outcome !== null).slice(0, PAST_INTENTS_SHOWN);
  if (!open) return { open, steps: [], companions: [], past };
  const [steps, companions] = await Promise.all([
    pool.query<Step>(
      `select e.id, to_char(e.happened_on, 'YYYY-MM-DD') as "happenedOn", e.title
       from events e
       where e.intent_id = $1 and e.visibility = 'public' and e.hidden_at is null
       order by e.happened_on desc, e.created_at desc limit $2`,
      [open.id, STEPS_SHOWN],
    ),
    companionsOf(open.id),
  ]);
  return { open, steps: steps.rows, companions, past };
}

async function companionsOf(intentId: string): Promise<Person[]> {
  const { rows } = await getPool().query<Person>(
    `select ${PERSON} from intent_companions c join spaces s on s.id = c.space_id
     where c.intent_id = $1 and s.hidden_at is null
     order by c.created_at desc limit $2`,
    [intentId, COMPANIONS_SHOWN],
  );
  return rows;
}

/**
 * Writes the intent of the person's capsule. "open" when one is open already: it has to be
 * closed first. "no-space" when the person has no capsule.
 */
export async function writeIntent(
  userId: string,
  intent: IntentInput,
): Promise<"written" | "open" | "no-space"> {
  const pool = getPool();
  const own = await pool.query<{ id: string }>("select id from spaces where user_id = $1", [
    userId,
  ]);
  if (!own.rows[0]) return "no-space";
  const { rowCount } = await pool.query(
    `insert into intents (space_id, body, due_on, place_id)
     select s.id, $2, $3, s.place_id from spaces s where s.user_id = $1
     on conflict (space_id) where closed_at is null do nothing`,
    [userId, intent.body, intent.dueOn],
  );
  return (rowCount ?? 0) > 0 ? "written" : "open";
}

/** Closes the open intent of the person's capsule, as done or as left, with a word on how it went. */
export async function closeIntent(userId: string, outcome: Outcome, note: string): Promise<void> {
  await getPool().query(
    `update intents i set closed_at = now(), outcome = $2, outcome_note = $3
     from spaces o where o.id = i.space_id and o.user_id = $1 and i.closed_at is null`,
    [userId, outcome, note],
  );
}

/**
 * The person's capsule stands with an open intent of another capsule. Nothing happens for one's
 * own intent, a closed or hidden one, or past the limit of intents one capsule may stand with.
 */
export async function standWith(userId: string, intentId: string): Promise<void> {
  await getPool().query(
    `insert into intent_companions (intent_id, space_id)
     select i.id, me.id
     from intents i join spaces o on o.id = i.space_id, spaces me
     where i.id = $2 and me.user_id = $1 and i.space_id <> me.id
       and i.closed_at is null and i.hidden_at is null and o.hidden_at is null
       and (select count(*) from intent_companions c where c.space_id = me.id) < $3
     on conflict do nothing`,
    [userId, intentId, COMPANION_MAX],
  );
}

export async function standNoMore(userId: string, intentId: string): Promise<void> {
  await getPool().query(
    `delete from intent_companions
     where intent_id = $2 and space_id = (select id from spaces where user_id = $1)`,
    [userId, intentId],
  );
}

/** Whether the person's capsule stands with an intent. */
export async function standsWith(userId: string, intentId: string): Promise<boolean> {
  const { rows } = await getPool().query<{ stands: boolean }>(
    `select exists (select 1 from intent_companions c join spaces me on me.id = c.space_id
                    where me.user_id = $1 and c.intent_id = $2) as stands`,
    [userId, intentId],
  );
  return rows[0]?.stands ?? false;
}

/** The capsule an intent belongs to, for the address a form answers on. */
export async function ownerOfIntent(intentId: string): Promise<string | undefined> {
  const { rows } = await getPool().query<{ handle: string }>(
    `select o.handle::text from intents i join spaces o on o.id = i.space_id
     where i.id = $1 and o.hidden_at is null`,
    [intentId],
  );
  return rows[0]?.handle;
}

/** An open intent on the page of a place, with its person and those who stand with it. */
export interface PlaceIntent {
  id: string;
  body: string;
  dueOn: string;
  owner: Person;
  companions: Person[];
}

/** What people here mean to change: the open intents written in a place, the latest first. */
export async function intentsAt(placeId: string): Promise<PlaceIntent[]> {
  const { rows } = await getPool().query<Person & { id: string; body: string; dueOn: string }>(
    `select i.id, i.body, to_char(i.due_on, 'YYYY-MM-DD') as "dueOn", ${PERSON}
     from intents i join spaces s on s.id = i.space_id
     where i.place_id = $1 and i.closed_at is null and i.hidden_at is null and s.hidden_at is null
     order by i.created_at desc limit $2`,
    [placeId, PLACE_INTENTS_SHOWN],
  );
  return Promise.all(
    rows.map(async ({ id, body, dueOn, ...owner }) => ({
      id,
      body,
      dueOn,
      owner,
      companions: await companionsOf(id),
    })),
  );
}
