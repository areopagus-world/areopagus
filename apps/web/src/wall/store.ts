import { getPool } from "@/db/pool";
import type { Person } from "@/follows/store";
import { NOTES_PER_DAY, NOTES_PER_WALL_PER_DAY } from "./rules";

/** A note on a wall, with the capsule that wrote it. */
export interface Note {
  id: string;
  body: string;
  /** The day it was written, as YYYY-MM-DD. */
  day: string;
  author: Person;
}

interface NoteRow extends Person {
  id: string;
  body: string;
  day: string;
}

/**
 * The latest notes on the wall of a capsule. A note hidden by a moderator, and any note whose
 * author's capsule is hidden, is left out.
 */
export async function wallOf(handle: string, limit: number): Promise<Note[]> {
  const { rows } = await getPool().query<NoteRow>(
    `select n.id, n.body, to_char(n.created_at at time zone 'UTC', 'YYYY-MM-DD') as day,
            s.handle, s.name, s.tagline,
            (select floor(extract(epoch from p.updated_at) * 1000)::bigint::text
             from space_portraits p where p.space_id = s.id) as portrait
     from wall_notes n
     join spaces w on w.id = n.space_id
     join spaces s on s.id = n.author_id
     where w.handle = $1 and n.hidden_at is null and s.hidden_at is null
     order by n.created_at desc limit $2`,
    [handle, limit],
  );
  return rows.map(({ id, body, day, ...author }) => ({ id, body, day, author }));
}

/**
 * The person's capsule leaves a note on the wall behind a handle. Whether they may write there is
 * checked by the caller; here only the daily limits are, so a wall cannot be flooded.
 */
export async function addNote(
  userId: string,
  handle: string,
  body: string,
): Promise<"added" | "limit"> {
  const { rowCount } = await getPool().query(
    `insert into wall_notes (space_id, author_id, body)
     select w.id, me.id, $3
     from spaces me, spaces w
     where me.user_id = $1 and w.handle = $2 and w.hidden_at is null
       and (select count(*) from wall_notes n
            where n.author_id = me.id and n.created_at > now() - interval '1 day') < $4
       and (select count(*) from wall_notes n
            where n.author_id = me.id and n.space_id = w.id
              and n.created_at > now() - interval '1 day') < $5`,
    [userId, handle, body, NOTES_PER_DAY, NOTES_PER_WALL_PER_DAY],
  );
  return (rowCount ?? 0) > 0 ? "added" : "limit";
}

/** Removes a note, for the one who wrote it and for the owner of the wall it is on. */
export async function removeNote(userId: string, id: string): Promise<void> {
  await getPool().query(
    `delete from wall_notes n
     using spaces me
     where n.id = $2 and me.user_id = $1 and (n.author_id = me.id or n.space_id = me.id)`,
    [userId, id],
  );
}
