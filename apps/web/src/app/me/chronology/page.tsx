import { notFound, redirect } from "next/navigation";
import { BODY_MAX, TITLE_MAX } from "@/chronology/rules";
import { ownTimeline } from "@/chronology/store";
import { authEnabled } from "@/identity/config";
import { currentUser } from "@/identity/session";
import { getT } from "@/i18n/server";
import { ownIntent } from "@/intents/store";
import { checkLevel, LEVELS } from "@/snapshots/rules";
import { findSpaceByUser } from "@/spaces/store";
import { levelTitle, SPIRAL_TITLE_MAX } from "@/spiral/rules";
import { spiralOf } from "@/spiral/store";
import { LevelSelect } from "../../level-select";
import { SpiralView } from "../../spiral";
import { sectionTitle, Timeline } from "../../timeline";
import { button, field, Screen } from "../../ui";

export const dynamic = "force-dynamic";

const hint = { color: "#a39b8f", fontSize: 15, margin: "-8px 0 16px" } as const;
const plain = {
  background: "none",
  border: 0,
  padding: 0,
  color: "#a39b8f",
  font: "inherit",
  fontSize: 15,
  textDecoration: "underline",
  cursor: "pointer",
} as const;

/**
 * The whole chronology of a person's capsule, for those who want more than the line on the
 * capsule page: an entry with its day, level and the entry it continues, the person's own spiral
 * with its names and its switch, and every entry, narrowed by level on request.
 */
export default async function Chronology({
  searchParams,
}: {
  searchParams: Promise<{ problem?: string; added?: string; level?: string; spiral?: string }>;
}) {
  if (!authEnabled()) notFound();
  const user = await currentUser();
  if (!user) redirect("/login");
  const [space, intent, query, events, spiral, { t }] = await Promise.all([
    findSpaceByUser(user.id),
    ownIntent(user.id),
    searchParams,
    ownTimeline(user.id),
    spiralOf({ userId: user.id }, "owner"),
    getT(),
  ]);
  // The chronology belongs to a capsule: without one there is nothing to keep here yet.
  if (!space) redirect("/me");
  const { problem, added } = query;
  // A level picked in the spiral narrows the chronology and is the level of the next entry.
  const level = checkLevel(query.level);
  const shown = level ? events.filter((event) => event.level === level) : events;
  const problems: Record<string, string> = {
    "event-date": t.common.problemDay,
    "event-title": t.common.problemEventTitle,
    "event-space": t.me.problemEventSpace,
    "event-full": t.me.problemEventFull,
  };
  const today = new Date().toISOString().slice(0, 10);
  return (
    <Screen title={t.me.chronology}>
      <p style={{ margin: "0 0 30px" }}>
        <a href="/me">{t.me.backToCapsule}</a>
      </p>
      {problem && problems[problem] ? (
        <p style={{ color: "#ff4a1c" }}>{problems[problem]}</p>
      ) : null}
      <section id="add">
        <p style={hint}>{t.me.chronologyHint}</p>
        {added ? <p>{t.me.added}</p> : null}
        <form method="post" action="/api/events" style={{ margin: "22px 0 0" }}>
          <input type="hidden" name="from" value="chronology" />
          <label>
            {t.common.day}
            <input style={field} type="date" name="day" defaultValue={today} required />
          </label>
          <label>
            {t.common.whatHappened}
            <input style={field} name="title" maxLength={TITLE_MAX} required />
          </label>
          <label>
            {t.common.details}
            <textarea style={{ ...field, minHeight: 110 }} name="body" maxLength={BODY_MAX} />
          </label>
          <LevelSelect t={t} selected={level} />
          {events.length > 0 ? (
            <label>
              {t.me.continues}
              <select style={field} name="continues" defaultValue="">
                <option value="">{t.me.standsAlone}</option>
                {events.slice(0, 50).map((event) => (
                  <option key={event.id} value={event.id}>
                    {event.happenedOn} · {event.title}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {intent ? (
            <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 14px" }}>
              <input type="checkbox" name="step" /> {t.intent.step}
            </label>
          ) : null}
          <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 22px" }}>
            <input type="checkbox" name="only_me" /> {t.me.onlyMe}
          </label>
          <button style={button} type="submit">
            {t.me.addEvent}
          </button>
        </form>
      </section>
      {spiral ? (
        <section id="spiral">
          <h2 style={sectionTitle}>{t.spiral.ownTitle}</h2>
          <p style={hint}>{t.spiral.ownLead}</p>
          {query.spiral === "saved" ? <p>{t.spiral.saved}</p> : null}
          <SpiralView
            spiral={spiral}
            t={t}
            current={level}
            href={(pick) =>
              pick ? `/me/chronology?level=${pick}#chronology` : "/me/chronology#chronology"
            }
          />
          <details style={{ margin: "22px 0 0" }}>
            <summary style={{ cursor: "pointer" }}>{t.spiral.settings}</summary>
            <form method="post" action="/api/spiral" style={{ margin: "18px 0 0" }}>
              <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 22px" }}>
                <input type="checkbox" name="public" defaultChecked={spiral.public} />{" "}
                {t.spiral.show}
              </label>
              {LEVELS.map((each) => {
                const name = t.snapshots.levels[each - 1]?.name ?? "";
                const own = spiral.levels.find((item) => item.level === each)?.title ?? "";
                return (
                  <label key={each}>
                    {t.spiral.titleLabel(each, name)}
                    <input
                      style={field}
                      name={`title_${each}`}
                      defaultValue={own}
                      placeholder={name}
                      maxLength={SPIRAL_TITLE_MAX}
                    />
                  </label>
                );
              })}
              <button style={button} type="submit">
                {t.spiral.save}
              </button>
            </form>
          </details>
        </section>
      ) : null}
      <section id="chronology">
        <h2 style={sectionTitle}>{t.me.allEntries}</h2>
        {level ? (
          <p style={hint}>
            {t.spiral.filtered(levelTitle(spiral?.levels, level, t.snapshots.levels))}{" "}
            <a href="/me/chronology#chronology">{t.spiral.all}</a>
          </p>
        ) : null}
        <Timeline
          events={shown}
          action={(event) => (
            <form method="post" action="/api/events/delete" style={{ margin: "10px 0 0" }}>
              <input type="hidden" name="id" value={event.id} />
              <input type="hidden" name="from" value="chronology" />
              <button type="submit" style={plain}>
                {t.common.remove}
              </button>
            </form>
          )}
        />
      </section>
    </Screen>
  );
}
