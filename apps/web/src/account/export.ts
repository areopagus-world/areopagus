import { getPool } from "@/db/pool";
import { EXPORT_FORMAT, EXPORT_VERSION, LEFT_OUT } from "./rules";

/** Everything the network holds about one person, as one document they can keep or carry away. */
export interface ExportDocument {
  format: typeof EXPORT_FORMAT;
  version: typeof EXPORT_VERSION;
  exportedAt: string;
  about: string;
  leftOut: Record<string, string>;
  account: Record<string, unknown> | null;
  capsule: Record<string, unknown> | null;
  passkeys: Record<string, unknown>[];
  chronology: Record<string, unknown>[];
  chronologyLinks: Record<string, unknown>[];
  follows: Record<string, unknown>[];
  wall: Record<string, unknown>[];
  intents: Record<string, unknown>[];
  intentCompanions: Record<string, unknown>[];
  communities: Record<string, unknown>[];
  questions: Record<string, unknown>[];
  answers: Record<string, unknown>[];
  snapshots: Record<string, unknown>[];
  reports: Record<string, unknown>[];
}

// Each query takes the id of the person as $1 and returns rows ready to be written as they are.
const QUERIES = {
  account: `select email, lang, notify, created_at from users where id = $1`,
  capsule: `select s.handle, s.name, s.tagline, s.about, s.theme, s.wall, s.place, s.place_id::text, p.name as place_name,
      p.country as place_country, s.skills, s.spiral_public, s.created_at, s.updated_at,
      s.hidden_at, s.hidden_note,
      coalesce((select json_agg(json_build_object('level', t.level, 'title', t.title) order by t.level)
                from spiral_titles t where t.space_id = s.id), '[]') as spiral_titles,
      (select json_build_object('mime', sp.mime, 'width', sp.width, 'height', sp.height,
                'updated_at', sp.updated_at,
                'base64', translate(encode(sp.image, 'base64'), E'\\n', ''))
       from space_portraits sp where sp.space_id = s.id) as portrait
    from spaces s left join places p on p.id = s.place_id where s.user_id = $1`,
  passkeys: `select id, encode(public_key, 'base64') as public_key, transports, device_type,
      backed_up, created_at, last_used_at
    from passkeys where user_id = $1 order by created_at`,
  chronology: `select e.id, e.happened_on::text, e.title, e.body, e.visibility, e.level, e.intent_id,
      e.place_id::text, p.name as place_name, c.handle as community, e.created_at,
      e.hidden_at, e.hidden_note
    from events e
    left join spaces s on s.id = e.space_id
    left join communities c on c.id = e.community_id
    left join places p on p.id = e.place_id
    where e.author_id = $1 or s.user_id = $1
    order by e.happened_on, e.created_at`,
  chronologyLinks: `select l.from_event, l.to_event, l.kind, l.created_at
    from event_links l
    join events e on e.id = l.from_event
    left join spaces s on s.id = e.space_id
    where e.author_id = $1 or s.user_id = $1
    order by l.created_at`,
  follows: `select 'you follow' as direction, them.handle, them.name, f.created_at
    from follows f join spaces me on me.id = f.follower_id join spaces them on them.id = f.followed_id
    where me.user_id = $1
    union all
    select 'follows you', them.handle, them.name, f.created_at
    from follows f join spaces me on me.id = f.followed_id join spaces them on them.id = f.follower_id
    where me.user_id = $1
    order by created_at`,
  wall: `select 'you wrote' as direction, w.handle as wall, me.handle as author, n.body,
           n.created_at, n.hidden_at, n.hidden_note
    from wall_notes n join spaces me on me.id = n.author_id join spaces w on w.id = n.space_id
    where me.user_id = $1
    union all
    select 'on your wall', me.handle, a.handle, n.body, n.created_at, n.hidden_at, n.hidden_note
    from wall_notes n join spaces me on me.id = n.space_id join spaces a on a.id = n.author_id
    where me.user_id = $1 and a.id <> me.id
    order by created_at`,
  intents: `select i.id, i.body, i.due_on::text, p.name as place_name, i.created_at, i.closed_at,
           i.outcome, i.outcome_note, i.hidden_at, i.hidden_note
    from intents i join spaces me on me.id = i.space_id left join places p on p.id = i.place_id
    where me.user_id = $1 order by i.created_at`,
  intentCompanions: `select 'you stand with' as direction, o.handle, i.body, c.created_at
    from intent_companions c join spaces me on me.id = c.space_id
    join intents i on i.id = c.intent_id join spaces o on o.id = i.space_id
    where me.user_id = $1
    union all
    select 'stands with you', them.handle, i.body, c.created_at
    from intent_companions c join intents i on i.id = c.intent_id
    join spaces me on me.id = i.space_id join spaces them on them.id = c.space_id
    where me.user_id = $1
    order by created_at`,
  communities: `select c.handle, c.name, c.about, c.place, m.role, m.joined_at,
      c.founder_id = $1 as founded, c.created_at
    from communities c
    left join community_members m on m.community_id = c.id and m.user_id = $1
    where m.user_id = $1 or c.founder_id = $1
    order by coalesce(m.joined_at, c.created_at)`,
  questions: `select q.id, q.title, q.body, q.skill, to_space.handle as to_capsule,
      q.place_id::text, p.name as place_name, q.created_at, q.hidden_at, q.hidden_note
    from questions q
    left join spaces to_space on to_space.id = q.to_space_id
    left join places p on p.id = q.place_id
    where q.author_id = $1
    order by q.created_at`,
  answers: `select a.id, a.question_id, q.title as question_title, a.body, a.thanked_at,
      a.created_at, a.hidden_at, a.hidden_note
    from answers a join questions q on q.id = a.question_id
    where a.author_id = $1
    order by a.created_at`,
  snapshots: `select s.place_id::text, p.name as place_name, s.level, s.parameter, s.value,
      s.resident, s.created_at
    from snapshots s join places p on p.id = s.place_id
    where s.author_id = $1
    order by s.created_at`,
  reports: `select kind, label, path, reason, details, contact, status, created_at, decided_at
    from reports where reporter_id = $1 order by created_at`,
} as const;

/**
 * Collects everything about the person in one read-only snapshot, so that nothing written while
 * it runs ends up half in the file.
 */
export async function exportFor(userId: string, about: string): Promise<ExportDocument> {
  const client = await getPool().connect();
  try {
    await client.query("begin isolation level repeatable read read only");
    const rows = async (sql: string) => (await client.query(sql, [userId])).rows;
    const [account] = await rows(QUERIES.account);
    const [capsule] = await rows(QUERIES.capsule);
    const document: ExportDocument = {
      format: EXPORT_FORMAT,
      version: EXPORT_VERSION,
      exportedAt: new Date().toISOString(),
      about,
      leftOut: LEFT_OUT,
      account: account ?? null,
      capsule: capsule ?? null,
      passkeys: await rows(QUERIES.passkeys),
      chronology: await rows(QUERIES.chronology),
      chronologyLinks: await rows(QUERIES.chronologyLinks),
      follows: await rows(QUERIES.follows),
      wall: await rows(QUERIES.wall),
      intents: await rows(QUERIES.intents),
      intentCompanions: await rows(QUERIES.intentCompanions),
      communities: await rows(QUERIES.communities),
      questions: await rows(QUERIES.questions),
      answers: await rows(QUERIES.answers),
      snapshots: await rows(QUERIES.snapshots),
      reports: await rows(QUERIES.reports),
    };
    await client.query("commit");
    return document;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
