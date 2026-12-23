import { getPool } from "@/db/pool";
import { CIRCLE_LIST_MAX, FOLLOW_MAX } from "./rules";

/** A capsule as it appears in a list of people: enough to show it and to link to it. */
export interface Person {
  handle: string;
  name: string;
  tagline: string;
  /** Version of the portrait, for its address; null when the capsule has none. */
  portrait: string | null;
}

const PERSON = `s.handle, s.name, s.tagline,
  (select floor(extract(epoch from p.updated_at) * 1000)::bigint::text
   from space_portraits p where p.space_id = s.id) as portrait`;

/**
 * The person's capsule starts following the capsule behind a handle. Nothing happens when either
 * is missing, when it is their own, when the other is hidden, or when they follow too many.
 */
export async function follow(userId: string, handle: string): Promise<void> {
  await getPool().query(
    `insert into follows (follower_id, followed_id)
     select me.id, them.id
     from spaces me, spaces them
     where me.user_id = $1 and them.handle = $2 and them.hidden_at is null and me.id <> them.id
       and (select count(*) from follows f where f.follower_id = me.id) < $3
     on conflict do nothing`,
    [userId, handle, FOLLOW_MAX],
  );
}

export async function unfollow(userId: string, handle: string): Promise<void> {
  await getPool().query(
    `delete from follows
     where follower_id = (select id from spaces where user_id = $1)
       and followed_id = (select id from spaces where handle = $2)`,
    [userId, handle],
  );
}

/** Takes the capsule behind a handle off those that follow the person's own capsule. */
export async function removeFollower(userId: string, handle: string): Promise<void> {
  await getPool().query(
    `delete from follows
     where followed_id = (select id from spaces where user_id = $1)
       and follower_id = (select id from spaces where handle = $2)`,
    [userId, handle],
  );
}

/** Whether the person's capsule follows the capsule behind a handle, and the other way round. */
export async function followsBetween(
  userId: string,
  handle: string,
): Promise<{ iFollow: boolean; followsMe: boolean }> {
  const { rows } = await getPool().query<{ iFollow: boolean; followsMe: boolean }>(
    `select
       exists (select 1 from follows f
               join spaces me on me.id = f.follower_id join spaces them on them.id = f.followed_id
               where me.user_id = $1 and them.handle = $2) as "iFollow",
       exists (select 1 from follows f
               join spaces me on me.id = f.followed_id join spaces them on them.id = f.follower_id
               where me.user_id = $1 and them.handle = $2) as "followsMe"`,
    [userId, handle],
  );
  return rows[0] ?? { iFollow: false, followsMe: false };
}

// The three lists around one capsule ("me"). `s` is always the other capsule; hidden ones are left out.
const CIRCLE = `from follows f
  join follows g on g.follower_id = f.followed_id and g.followed_id = f.follower_id
  join spaces me on me.id = f.follower_id
  join spaces s on s.id = f.followed_id
  where s.hidden_at is null`;
const FOLLOWERS = `from follows g
  join spaces me on me.id = g.followed_id
  join spaces s on s.id = g.follower_id
  where s.hidden_at is null
    and not exists (select 1 from follows f where f.follower_id = me.id and f.followed_id = s.id)`;
const FOLLOWING = `from follows f
  join spaces me on me.id = f.follower_id
  join spaces s on s.id = f.followed_id
  where s.hidden_at is null
    and not exists (select 1 from follows g where g.follower_id = s.id and g.followed_id = me.id)`;

/** The circle of a capsule, for its public page: those it follows who follow it back, latest first. */
export async function circleOf(handle: string, limit: number): Promise<Person[]> {
  const { rows } = await getPool().query<Person>(
    `select ${PERSON} ${CIRCLE} and me.handle = $1 and me.hidden_at is null
     order by greatest(f.created_at, g.created_at) desc limit $2`,
    [handle, limit],
  );
  return rows;
}

export interface OwnCircle {
  circle: Person[];
  /** Capsules that follow the person and are not followed back. */
  followers: Person[];
  /** Capsules the person follows that do not follow back. */
  following: Person[];
}

/** Everything around the person's own capsule, for the page only they see. */
export async function ownCircle(userId: string): Promise<OwnCircle> {
  const pool = getPool();
  const list = async (sql: string) =>
    (await pool.query<Person>(sql, [userId, CIRCLE_LIST_MAX])).rows;
  const [circle, followers, following] = await Promise.all([
    list(
      `select ${PERSON} ${CIRCLE} and me.user_id = $1 order by greatest(f.created_at, g.created_at) desc limit $2`,
    ),
    list(`select ${PERSON} ${FOLLOWERS} and me.user_id = $1 order by g.created_at desc limit $2`),
    list(`select ${PERSON} ${FOLLOWING} and me.user_id = $1 order by f.created_at desc limit $2`),
  ]);
  return { circle, followers, following };
}

/** Whether someone follows the person and is not followed back yet. A yes or a no, never a number. */
export async function someoneWaits(userId: string): Promise<boolean> {
  const { rows } = await getPool().query<{ waits: boolean }>(
    `select exists (select 1 ${FOLLOWERS} and me.user_id = $1) as waits`,
    [userId],
  );
  return rows[0]?.waits ?? false;
}
