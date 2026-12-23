import { notFound, redirect } from "next/navigation";
import type { FollowAction } from "@/follows/rules";
import { ownCircle, type Person } from "@/follows/store";
import { authEnabled } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { getT } from "@/i18n/server";
import { findSpaceByUser } from "@/spaces/store";
import { PeopleRows } from "../../people";
import { sectionTitle } from "../../timeline";
import { button, Screen } from "../../ui";

export const dynamic = "force-dynamic";

const small = { ...button, padding: "10px 16px", fontSize: 16 } as const;
const ghost = { ...small, background: "transparent", color: "#f3efe6" } as const;

/**
 * The people around one's own capsule, seen by its owner only: those who follow and wait for an
 * answer, the circle, and those the owner follows. Lists, never numbers.
 */
export default async function Circle() {
  if (!authEnabled()) notFound();
  const user = await currentUser();
  if (!user) redirect("/login");
  const [space, { t }] = await Promise.all([findSpaceByUser(user.id), getT()]);
  if (!space) redirect("/me");
  const { circle, followers, following } = await ownCircle(user.id);

  const act = (person: Person, action: FollowAction, label: string, style: typeof small) => (
    <form method="post" action="/api/follows">
      <input type="hidden" name="handle" value={person.handle} />
      <input type="hidden" name="action" value={action} />
      <input type="hidden" name="from" value="circle" />
      <button type="submit" style={style}>
        {label}
      </button>
    </form>
  );
  const nobody = circle.length + followers.length + following.length === 0;
  return (
    <Screen title={t.circle.title}>
      <p style={{ margin: "0 0 26px" }}>
        <a href="/me">{t.me.backToCapsule}</a>
      </p>
      <p style={{ color: "#a39b8f", fontSize: 16, margin: 0 }}>{t.circle.lead}</p>
      {nobody ? (
        <p style={{ margin: "34px 0 0" }}>
          {t.circle.empty} <a href="/search">{t.circle.find}</a>
        </p>
      ) : null}
      {followers.length > 0 ? (
        <section id="followers">
          <h2 style={sectionTitle}>{t.circle.followers}</h2>
          <PeopleRows
            people={followers}
            action={(person) => (
              <>
                {act(person, "follow", t.circle.followBack, small)}
                {act(person, "remove", t.circle.remove, ghost)}
              </>
            )}
          />
        </section>
      ) : null}
      {circle.length > 0 ? (
        <section id="circle">
          <h2 style={sectionTitle}>{t.circle.circle}</h2>
          <PeopleRows
            people={circle}
            action={(person) => act(person, "unfollow", t.circle.unfollow, ghost)}
          />
        </section>
      ) : null}
      {following.length > 0 ? (
        <section id="following">
          <h2 style={sectionTitle}>{t.circle.following}</h2>
          <PeopleRows
            people={following}
            action={(person) => act(person, "unfollow", t.circle.unfollow, ghost)}
          />
        </section>
      ) : null}
    </Screen>
  );
}
