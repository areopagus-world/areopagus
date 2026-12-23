import { getPool } from "@/db/pool";
import { PORTRAIT_MIME, type Portrait } from "./portrait";

// Where portraits are kept. Today it is a table next to the capsules; if pictures ever move to
// object storage, this file is the only one that changes.

export interface StoredPortrait {
  image: Buffer;
  mime: string;
  /** Changes whenever the picture does; pages put it in the address so browsers can keep the file. */
  version: string;
}

/** Sets the portrait of the person's capsule. False when the person has no capsule yet. */
export async function savePortrait(userId: string, portrait: Portrait): Promise<boolean> {
  const { rowCount } = await getPool().query(
    `insert into space_portraits (space_id, image, mime, width, height)
     select id, $2, $3, $4, $5 from spaces where user_id = $1
     on conflict (space_id) do update
       set image = excluded.image, mime = excluded.mime, width = excluded.width,
           height = excluded.height, updated_at = now()`,
    [userId, portrait.image, PORTRAIT_MIME, portrait.width, portrait.height],
  );
  return (rowCount ?? 0) > 0;
}

export async function removePortrait(userId: string): Promise<void> {
  await getPool().query(
    "delete from space_portraits where space_id = (select id from spaces where user_id = $1)",
    [userId],
  );
}

/** The portrait behind a public address. A capsule hidden by a moderator shows none. */
export async function findPortrait(handle: string): Promise<StoredPortrait | undefined> {
  const { rows } = await getPool().query<StoredPortrait>(
    `select p.image, p.mime, floor(extract(epoch from p.updated_at) * 1000)::bigint::text as version
     from space_portraits p join spaces s on s.id = p.space_id
     where s.handle = $1 and s.hidden_at is null`,
    [handle],
  );
  return rows[0];
}
