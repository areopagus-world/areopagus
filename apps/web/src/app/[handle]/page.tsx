import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { publicTimeline } from "@/chronology/store";
import { communitiesOfSpace, findCommunity } from "@/communities/store";
import { CIRCLE_SHOWN, tie } from "@/follows/rules";
import { circleOf, followsBetween } from "@/follows/store";
import { authEnabled } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { formatDay } from "@/i18n/locales";
import { getT } from "@/i18n/server";
import { isOverdue } from "@/intents/rules";
import { intentsOf, standsWith } from "@/intents/store";
import { recentQuestions } from "@/questions/store";
import { checkLevel } from "@/snapshots/rules";
import { PORTRAIT_SIDE } from "@/spaces/portrait";
import { checkHandle } from "@/spaces/rules";
import { findSpaceByHandle, findSpaceByUser } from "@/spaces/store";
import { DEFAULT_THEME, themeCss } from "@/spaces/themes";
import { levelTitle } from "@/spiral/rules";
import { spiralOf } from "@/spiral/store";
import { mayWrite, NOTE_MAX, WALL_SHOWN } from "@/wall/rules";
import { markWallSeen, wallOf } from "@/wall/store";
import { CommunityList } from "../community-list";
import { Face, Faces, PeopleGrid } from "../people";
import { QuestionList } from "../question-list";
import { SpiralView } from "../spiral";
import { reportEvent, sectionTitle, Timeline } from "../timeline";
import { button, field } from "../ui";
import { CommunityPage } from "./community";

export const dynamic = "force-dynamic";

function handleOf(raw: string): string | undefined {
  const checked = checkHandle(decodeURIComponent(raw));
  return "handle" in checked ? checked.handle : undefined;
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ handle: string }>;
}): Promise<Metadata> {
  const handle = handleOf((await params).handle);
  const found = handle
    ? ((await findSpaceByHandle(handle)) ?? (await findCommunity(handle)))
    : undefined;
  const { t } = await getT();
  return found
    ? { title: `${found.name} · ${t.brand}`, description: found.about.slice(0, 160) }
    : {};
}

/** The public page behind an address: a space, or a community. areopagus.world/<handle>. */
export default async function SpacePage({
  params,
  searchParams,
}: {
  params: Promise<{ handle: string }>;
  searchParams: Promise<{ problem?: string; level?: string }>;
}) {
  const handle = handleOf((await params).handle);
  if (!handle) notFound();
  const space = await findSpaceByHandle(handle);
  if (!space) {
    const community = await findCommunity(handle);
    if (!community) notFound();
    const { problem } = await searchParams;
    return problem ? (
      <CommunityPage community={community} problem={problem} />
    ) : (
      <CommunityPage community={community} />
    );
  }
  const [all, communities, circle, intents, notes, questions, spiral, query, { locale, t }] =
    await Promise.all([
      publicTimeline(space.handle),
      communitiesOfSpace(space.handle),
      circleOf(space.handle, CIRCLE_SHOWN),
      intentsOf(space.handle),
      space.wall === "off" ? [] : wallOf(space.handle, WALL_SHOWN),
      recentQuestions({ toHandle: space.handle }),
      spiralOf({ handle: space.handle }, "public"),
      searchParams,
      getT(),
    ]);
  // A level picked in the spiral narrows the chronology; without a shown spiral there is no picking.
  const level = spiral ? checkLevel(query.level) : undefined;
  const events = level ? all.filter((event) => event.level === level) : all;
  const levelName = level ? levelTitle(spiral?.levels, level, t.snapshots.levels) : undefined;
  // Who is looking: the owner, a person with a capsule of their own, or anyone else.
  const visitor = authEnabled() ? await currentUser() : undefined;
  const mine = visitor ? await findSpaceByUser(visitor.id) : undefined;
  const own = mine?.handle === space.handle;
  const bond =
    visitor && mine && !own
      ? await followsBetween(visitor.id, space.handle).then((b) => tie(b.iFollow, b.followsMe))
      : undefined;
  const follows = bond === "following" || bond === "circle";
  const intent = intents.open;
  const stands =
    intent && visitor && mine && !own ? await standsWith(visitor.id, intent.id) : false;
  // The owner looking at their own page has seen what is on the wall.
  if (own && visitor && notes.length > 0) await markWallSeen(visitor.id);
  const canWrite = mayWrite({ setting: space.wall, own, hasCapsule: Boolean(mine), tie: bond });
  const wallProblems: Record<string, string> = {
    "note-closed": t.wall.problemClosed,
    "note-empty": t.wall.problemEmpty,
    "note-limit": t.wall.problemLimit,
  };
  const wallProblem = query.problem ? wallProblems[query.problem] : undefined;
  const act = { ...button, padding: "12px 20px", fontSize: 17 } as const;
  const actGhost = {
    ...act,
    background: "transparent",
    color: "var(--ink)",
    borderColor: "var(--ink)",
  } as const;
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "12vh 20px 16vh" }}>
      {/* The look the person picked dresses the whole page. The rule is built from a fixed list. */}
      {space.theme === DEFAULT_THEME ? null : <style>{themeCss(space.theme)}</style>}
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "flex-end",
          gap: "20px 28px",
          margin: "0 0 22px",
        }}
      >
        {space.portrait ? (
          <img
            src={`/${space.handle}/portrait?v=${space.portrait}`}
            alt={t.space.portraitAlt(space.name)}
            width={PORTRAIT_SIDE}
            height={PORTRAIT_SIDE}
            style={{ display: "block", width: 148, height: 148, objectFit: "cover", flex: "none" }}
          />
        ) : null}
        <div style={{ flex: "1 1 280px", minWidth: 0 }}>
          <p
            style={{
              fontFamily: "ui-monospace, Menlo, monospace",
              fontSize: 14,
              color: "var(--muted)",
              margin: 0,
            }}
          >
            areopagus.world/{space.handle}
          </p>
          <h1
            style={{
              fontFamily: "Unbounded, system-ui, sans-serif",
              fontWeight: 800,
              fontSize: "clamp(40px, 9vw, 96px)",
              lineHeight: 0.98,
              letterSpacing: "-0.03em",
              margin: "18px 0 0",
              overflowWrap: "anywhere",
            }}
          >
            {space.name}
          </h1>
        </div>
      </header>
      {space.place ? (
        <p
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            fontSize: 19,
            margin: "0 0 34px",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 9,
              height: 9,
              borderRadius: "50%",
              background: "var(--accent)",
              boxShadow: "0 0 14px var(--accent)",
            }}
          />
          {space.placeId ? (
            <a href={`/places/${space.placeId}`} style={{ color: "inherit" }}>
              {space.place}
            </a>
          ) : (
            space.place
          )}
        </p>
      ) : null}
      {space.tagline ? (
        <p
          style={{
            fontSize: "clamp(20px, 3.4vw, 26px)",
            lineHeight: 1.35,
            fontWeight: 600,
            maxWidth: 620,
            margin: "0 0 28px",
            overflowWrap: "anywhere",
          }}
        >
          {space.tagline}
        </p>
      ) : null}
      {space.about ? (
        <p
          style={{
            fontSize: 20,
            lineHeight: 1.55,
            whiteSpace: "pre-wrap",
            maxWidth: 620,
            margin: "0 0 40px",
          }}
        >
          {space.about}
        </p>
      ) : null}
      {authEnabled() ? (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: "12px 16px",
            margin: "0 0 40px",
          }}
        >
          {own ? (
            <a href="/me" style={{ ...actGhost, textDecoration: "none" }}>
              {t.space.edit}
            </a>
          ) : bond ? (
            <form method="post" action="/api/follows">
              <input type="hidden" name="handle" value={space.handle} />
              <input type="hidden" name="action" value={follows ? "unfollow" : "follow"} />
              <button
                type="submit"
                style={
                  follows
                    ? actGhost
                    : {
                        ...act,
                        background: "var(--ink)",
                        color: "var(--bg)",
                        borderColor: "var(--ink)",
                      }
                }
              >
                {follows
                  ? t.circle.unfollow
                  : bond === "follower"
                    ? t.circle.followBack
                    : t.circle.follow}
              </button>
            </form>
          ) : (
            <a
              href={visitor ? "/me" : "/login"}
              style={{
                ...act,
                background: "var(--ink)",
                color: "var(--bg)",
                borderColor: "var(--ink)",
                textDecoration: "none",
              }}
            >
              {t.circle.follow}
            </a>
          )}
          {own ? null : (
            <a
              href={`/questions/new?to=${space.handle}`}
              style={{ ...actGhost, textDecoration: "none" }}
            >
              {t.space.askShort}
            </a>
          )}
          {bond && bond !== "none" ? (
            <span style={{ color: "var(--muted)", fontSize: 16 }}>
              {bond === "circle"
                ? t.circle.inCircle
                : bond === "following"
                  ? t.circle.youFollow
                  : t.circle.followsYou}
            </span>
          ) : null}
        </div>
      ) : null}
      {intent || intents.past.length > 0 || own ? (
        <section id="intent" style={{ margin: "0 0 48px" }}>
          {intent ? (
            <>
              <p style={{ margin: 0, fontSize: 15, color: "var(--muted)" }}>
                <span
                  style={{
                    color: "var(--accent)",
                    fontWeight: 600,
                    letterSpacing: "0.12em",
                    textTransform: "uppercase",
                  }}
                >
                  {t.intent.title}
                </span>{" "}
                · {t.intent.by(formatDay(intent.dueOn, locale))}
                {intent.place ? (
                  <>
                    {" "}
                    · <a href={`/places/${intent.place.id}`}>{intent.place.name}</a>
                  </>
                ) : null}
                {isOverdue(intent.dueOn) ? ` · ${t.intent.overdue}` : null}
              </p>
              <p
                style={{
                  margin: "10px 0 0",
                  fontSize: "clamp(24px, 4.6vw, 38px)",
                  lineHeight: 1.22,
                  fontWeight: 600,
                  letterSpacing: "-0.01em",
                  overflowWrap: "anywhere",
                }}
              >
                {intent.body}
              </p>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  gap: "12px 18px",
                  margin: "20px 0 0",
                }}
              >
                {own ? (
                  <a href="/me#intent">{t.intent.manage}</a>
                ) : !authEnabled() ? null : visitor && mine ? (
                  <form method="post" action="/api/intent/join">
                    <input type="hidden" name="id" value={intent.id} />
                    <input type="hidden" name="action" value={stands ? "leave" : "join"} />
                    <button type="submit" style={stands ? actGhost : act}>
                      {stands ? t.intent.leave : t.intent.join}
                    </button>
                  </form>
                ) : (
                  <a href={visitor ? "/me" : "/login"} style={{ ...act, textDecoration: "none" }}>
                    {t.intent.join}
                  </a>
                )}
                {intents.companions.length > 0 ? (
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span style={{ color: "var(--muted)", fontSize: 15 }}>{t.intent.with}</span>
                    <Faces people={intents.companions} />
                  </div>
                ) : null}
              </div>
              {intents.steps.length > 0 ? (
                <div style={{ margin: "24px 0 0" }}>
                  <p style={{ margin: "0 0 6px", color: "var(--muted)", fontSize: 15 }}>
                    {t.intent.steps}
                  </p>
                  <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
                    {intents.steps.map((step) => (
                      <li key={step.id} style={{ padding: "5px 0" }}>
                        <time dateTime={step.happenedOn} style={{ color: "var(--muted)" }}>
                          {formatDay(step.happenedOn, locale)}
                        </time>{" "}
                        · {step.title}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {own ? null : (
                <p style={{ margin: "14px 0 0", fontSize: 14 }}>
                  <a href={`/report?intent=${intent.id}`} style={{ color: "var(--dim)" }}>
                    {t.common.report}
                  </a>
                </p>
              )}
            </>
          ) : own ? (
            <p style={{ margin: 0 }}>
              <a href="/me#intent">{t.intent.write}</a>
            </p>
          ) : null}
          {intents.past.length > 0 ? (
            <details style={{ margin: "18px 0 0" }}>
              <summary style={{ cursor: "pointer", color: "var(--muted)", fontSize: 15 }}>
                {t.intent.past}
              </summary>
              <ul style={{ listStyle: "none", margin: "10px 0 0", padding: 0 }}>
                {intents.past.map((past) => (
                  <li
                    key={past.id}
                    style={{ padding: "10px 0", borderTop: "1px solid var(--line)" }}
                  >
                    <p style={{ margin: 0 }}>{past.body}</p>
                    <p style={{ margin: "4px 0 0", fontSize: 15, color: "var(--muted)" }}>
                      {t.intent.by(formatDay(past.dueOn, locale))} ·{" "}
                      {past.outcome === "done" ? t.intent.done : t.intent.left}
                      {past.outcomeNote ? `: ${past.outcomeNote}` : ""}
                    </p>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}
      {space.skills.length > 0 ? (
        <ul
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 10,
            listStyle: "none",
            margin: 0,
            padding: 0,
          }}
        >
          {space.skills.map((skill) => (
            <li key={skill}>
              <a
                href={`/search?q=${encodeURIComponent(skill)}`}
                style={{
                  padding: "9px 14px",
                  border: "2px solid var(--ink)",
                  fontSize: 16,
                  fontWeight: 600,
                  display: "block",
                  textDecoration: "none",
                }}
              >
                {skill}
              </a>
            </li>
          ))}
        </ul>
      ) : null}
      {circle.length > 0 ? (
        <section id="circle">
          <h2 style={sectionTitle}>{t.circle.circle}</h2>
          <PeopleGrid people={circle} />
        </section>
      ) : null}
      {communities.length > 0 ? (
        <section>
          <h2 style={sectionTitle}>{t.space.communities}</h2>
          <CommunityList communities={communities} />
        </section>
      ) : null}
      {spiral ? (
        <section id="spiral">
          <h2 style={sectionTitle}>{t.spiral.title}</h2>
          <p style={{ color: "var(--muted)", margin: 0, maxWidth: 620 }}>{t.spiral.lead}</p>
          <SpiralView
            spiral={spiral}
            t={t}
            current={level}
            href={(pick) =>
              pick ? `/${space.handle}?level=${pick}#chronology` : `/${space.handle}#chronology`
            }
          />
        </section>
      ) : null}
      {all.length > 0 ? (
        <section id="chronology">
          <h2 style={sectionTitle}>{t.space.chronology}</h2>
          {levelName ? (
            <p style={{ color: "var(--muted)" }}>
              {t.spiral.filtered(levelName)}{" "}
              <a href={`/${space.handle}#chronology`}>{t.spiral.all}</a>
            </p>
          ) : null}
          <Timeline events={events} action={(event) => reportEvent(event, t.common.report)} />
        </section>
      ) : null}
      {space.wall !== "off" && (notes.length > 0 || canWrite) ? (
        <section id="wall">
          <h2 style={sectionTitle}>{t.wall.title}</h2>
          {wallProblem ? <p style={{ color: "var(--accent)" }}>{wallProblem}</p> : null}
          {canWrite ? (
            <form method="post" action="/api/wall" style={{ margin: "0 0 30px" }}>
              <input type="hidden" name="handle" value={space.handle} />
              <label>
                {own ? t.wall.writeOwn : t.wall.write(space.name)}
                <textarea
                  style={{
                    ...field,
                    minHeight: 90,
                    color: "var(--ink)",
                    borderColor: "var(--ink)",
                  }}
                  name="body"
                  maxLength={NOTE_MAX}
                  required
                />
              </label>
              <button type="submit" style={act}>
                {t.wall.post}
              </button>
            </form>
          ) : space.wall === "circle" && !own ? (
            <p style={{ color: "var(--muted)", fontSize: 16, margin: "0 0 26px" }}>
              {t.wall.onlyCircle}
            </p>
          ) : null}
          <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {notes.map((note) => (
              <li
                key={note.id}
                id={`n-${note.id}`}
                style={{
                  display: "flex",
                  gap: 16,
                  padding: "18px 0",
                  borderTop: "1px solid var(--line)",
                }}
              >
                <a href={`/${note.author.handle}`} aria-hidden="true" tabIndex={-1}>
                  <Face person={note.author} size={48} />
                </a>
                <div style={{ flex: "1 1 auto", minWidth: 0 }}>
                  <p style={{ margin: 0, fontSize: 15, color: "var(--muted)" }}>
                    <a
                      href={`/${note.author.handle}`}
                      style={{ color: "var(--ink)", fontWeight: 600 }}
                    >
                      {note.author.name}
                    </a>{" "}
                    · <time dateTime={note.day}>{formatDay(note.day, locale)}</time>
                  </p>
                  <p
                    style={{ margin: "6px 0 0", whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
                  >
                    {note.body}
                  </p>
                  {own || mine?.handle === note.author.handle ? (
                    <form method="post" action="/api/wall/remove" style={{ margin: "8px 0 0" }}>
                      <input type="hidden" name="id" value={note.id} />
                      <input type="hidden" name="handle" value={space.handle} />
                      <button
                        type="submit"
                        style={{
                          background: "none",
                          border: 0,
                          padding: 0,
                          color: "var(--muted)",
                          font: "inherit",
                          fontSize: 14,
                          textDecoration: "underline",
                          cursor: "pointer",
                        }}
                      >
                        {t.common.remove}
                      </button>
                    </form>
                  ) : (
                    <p style={{ margin: "8px 0 0", fontSize: 14 }}>
                      <a href={`/report?note=${note.id}`} style={{ color: "var(--dim)" }}>
                        {t.common.report}
                      </a>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section>
        <h2 style={sectionTitle}>{t.space.questions}</h2>
        {questions.length > 0 ? <QuestionList questions={questions} /> : null}
        <p style={{ margin: "22px 0 0" }}>
          <a href={`/questions/new?to=${space.handle}`}>{t.space.ask(space.name)}</a>
        </p>
      </section>
      <p style={{ margin: "64px 0 0", fontSize: 14 }}>
        <a href={`/report?space=${space.handle}`} style={{ color: "var(--dim)" }}>
          {t.common.reportPage}
        </a>
      </p>
    </main>
  );
}
