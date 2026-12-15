import { getPool } from "@/db/pool";

/**
 * Deletes a person and everything that is theirs, in one transaction. Most of it goes with the
 * account through the foreign keys: capsule and its chronology, spiral, passkeys, sessions,
 * memberships, questions (with the answers to them), answers, snapshots. Three things are done
 * by hand because the keys keep them: entries the person wrote in communities, the contact
 * address they left on a report, and their sign-in links, which are kept by e-mail address.
 * Communities they founded stay with their members, without a founder.
 */
export async function eraseAccount(userId: string): Promise<boolean> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const { rows } = await client.query<{ email: string }>(
      "select email from users where id = $1 for update",
      [userId],
    );
    const email = rows[0]?.email;
    if (email === undefined) {
      await client.query("rollback");
      return false;
    }
    await client.query("delete from events where author_id = $1", [userId]);
    await client.query("update reports set contact = '' where reporter_id = $1", [userId]);
    await client.query("delete from login_tokens where email = $1", [email]);
    await client.query("delete from users where id = $1", [userId]);
    await client.query("commit");
    return true;
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}
