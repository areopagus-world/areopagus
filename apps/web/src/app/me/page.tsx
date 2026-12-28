import { notFound, redirect } from "next/navigation";
import { BODY_MAX, TITLE_MAX } from "@/chronology/rules";
import { ownTimeline } from "@/chronology/store";
import { someoneWaits } from "@/follows/store";
import { authEnabled } from "@/identity/config";
import { countPasskeys } from "@/identity/passkeys";
import { currentUser } from "@/identity/session";
import { recipient, rememberLocale } from "@/identity/settings";
import { formatDay } from "@/i18n/locales";
import { getT } from "@/i18n/server";
import { INTENT_MAX, isOverdue, OUTCOME_NOTE_MAX } from "@/intents/rules";
import { ownIntent, ownPastIntents } from "@/intents/store";
import { PORTRAIT_ACCEPT, PORTRAIT_SIDE, PORTRAIT_UPLOAD_MAX_MB } from "@/spaces/portrait";
import { HANDLE_FIELD_PATTERN, MAX_SKILLS, TAGLINE_MAX } from "@/spaces/rules";
import { findSpaceByUser } from "@/spaces/store";
import { DEFAULT_THEME, THEME_IDS, THEMES } from "@/spaces/themes";
import { WALL_SETTINGS } from "@/wall/rules";
import { wallHasNews } from "@/wall/store";
import { PasskeyAdd } from "../passkey-buttons";
import { sectionTitle, Timeline } from "../timeline";
import { button, field, Screen } from "../ui";
import { PlaceField } from "./place-field";

export const dynamic = "force-dynamic";

const hint = { color: "#a39b8f", fontSize: 15, margin: "-8px 0 16px" } as const;
// The account part of the page: one section, a row per setting, the deletion last and apart.
const danger = "#ff4a1c";
const row = { padding: "28px 0", borderTop: "1px solid #3a342e" } as const;
const rowTitle = { fontSize: 18, fontWeight: 600, margin: "0 0 6px" } as const;
const rowHint = { color: "#a39b8f", fontSize: 15, margin: "0 0 14px" } as const;
const ghost = {
  ...button,
  background: "transparent",
  color: "#f3efe6",
  padding: "11px 18px",
  fontSize: 16,
} as const;
const check = { display: "flex", alignItems: "flex-start", gap: 12, margin: "0 0 18px" } as const;
const checkbox = {
  width: 20,
  height: 20,
  margin: "3px 0 0",
  accentColor: danger,
  flex: "none",
} as const;
const chip = {
  fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
  fontSize: 16,
  padding: "2px 6px",
  border: "1px solid #6b6259",
  whiteSpace: "nowrap",
} as const;
/** How many of the latest entries the capsule page shows; the rest live on /me/chronology. */
const LATEST = 5;
const lead = { fontSize: 20, lineHeight: 1.45, margin: "0 0 30px" } as const;
const more = { cursor: "pointer", color: "#a39b8f", fontSize: 15, padding: "11px 0" } as const;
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
 * The page a person runs their capsule from. Without a capsule it asks for three things only: an
 * address, a name and a look. With one it puts what is done most often on top: the portrait, a
 * line for what is new, then the page itself. The whole chronology, with levels and the spiral,
 * has its own page.
 */
export default async function Me({
  searchParams,
}: {
  searchParams: Promise<{
    problem?: string;
    saved?: string;
    added?: string;
    settings?: string;
    portrait?: string;
    intent?: string;
  }>;
}) {
  if (!authEnabled()) notFound();
  const user = await currentUser();
  if (!user) redirect("/login");
  const [space, waits, wallNews, intent, pastIntents, query, passkeys, events, me, { locale, t }] =
    await Promise.all([
      findSpaceByUser(user.id),
      someoneWaits(user.id),
      wallHasNews(user.id),
      ownIntent(user.id),
      ownPastIntents(user.id),
      searchParams,
      countPasskeys(user.id),
      ownTimeline(user.id),
      recipient(user.id),
      getT(),
    ]);
  const { problem, saved, added, settings } = query;
  // E-mails to this person go out in the language they read the network in.
  await rememberLocale(user.id, locale);
  const problems: Record<string, string> = {
    format: t.common.problemFormat,
    reserved: t.common.problemReserved,
    taken: t.me.problemTaken,
    name: t.common.problemName,
    "event-date": t.common.problemDay,
    "event-title": t.common.problemEventTitle,
    "event-space": t.me.problemEventSpace,
    "event-full": t.me.problemEventFull,
    confirm: t.me.deleteProblem,
    "intent-text": t.intent.problemText,
    "intent-date": t.intent.problemDate,
    "intent-open": t.intent.problemOpen,
    "portrait-empty": t.me.problemPortraitEmpty,
    "portrait-size": t.me.problemPortraitSize(PORTRAIT_UPLOAD_MAX_MB),
    "portrait-type": t.me.problemPortraitType,
  };
  const addressProblem = problem === "format" || problem === "reserved" || problem === "taken";
  const today = new Date().toISOString().slice(0, 10);
  const address = (
    <>
      <label>
        {t.common.address}
        <input
          style={field}
          name="handle"
          defaultValue={space?.handle ?? ""}
          pattern={HANDLE_FIELD_PATTERN}
          title={t.me.addressTitle}
          minLength={3}
          maxLength={30}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
      </label>
      <p style={hint}>{t.me.addressHint}</p>
    </>
  );
  const name = (
    <label>
      {t.common.name}
      <input style={field} name="name" defaultValue={space?.name ?? ""} maxLength={80} required />
    </label>
  );
  const look = (
    <fieldset style={{ border: 0, padding: 0, margin: "0 0 30px", minWidth: 0 }}>
      <legend style={{ padding: 0, margin: "0 0 10px" }}>{t.me.look}</legend>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {THEME_IDS.map((id) => {
          const theme = THEMES[id];
          return (
            <label
              key={id}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                minHeight: 52,
                padding: "0 18px 0 14px",
                fontWeight: 600,
                color: theme.ink,
                background: theme.bg,
                border: `2px solid ${theme.ink}`,
                cursor: "pointer",
              }}
            >
              <input
                type="radio"
                name="theme"
                value={id}
                defaultChecked={(space?.theme ?? DEFAULT_THEME) === id}
                style={{ width: 18, height: 18, margin: 0, accentColor: theme.accent }}
              />
              {t.me.looks[id]}
            </label>
          );
        })}
      </div>
      <p style={{ ...hint, margin: "10px 0 0" }}>{t.me.lookHint}</p>
    </fieldset>
  );
  return (
    <Screen title={space ? t.me.titleHave : t.me.titleMake}>
      {problem && problems[problem] ? (
        <p style={{ color: "#ff4a1c" }}>{problems[problem]}</p>
      ) : null}
      {space?.hiddenNote != null ? (
        <p style={{ color: "#ff4a1c" }}>
          {t.me.hidden(space.hiddenNote)} <a href="/legal">{t.me.legalNotice}</a>.
        </p>
      ) : null}
      {saved && space ? (
        <p>
          {t.me.saved}{" "}
          <a
            href={`/${space.handle}`}
            style={{ color: "#ff4a1c" }}
          >{`areopagus.world/${space.handle}`}</a>
        </p>
      ) : null}
      {space ? null : (
        <>
          <p style={lead}>{t.me.makeLead}</p>
          <form method="post" action="/api/space" encType="multipart/form-data">
            {address}
            {name}
            <label>
              {t.me.portrait}
              <input
                style={{ ...field, padding: "11px 12px" }}
                type="file"
                name="portrait"
                accept={PORTRAIT_ACCEPT}
              />
            </label>
            <p style={hint}>{t.me.portraitHint(PORTRAIT_UPLOAD_MAX_MB)}</p>
            {look}
            <button style={button} type="submit">
              {t.me.create}
            </button>
          </form>
        </>
      )}
      {space ? (
        <section id="portrait" style={{ margin: "0 0 40px" }}>
          <div
            style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "16px 22px" }}
          >
            {space.portrait && space.hiddenNote == null ? (
              <img
                src={`/${space.handle}/portrait?v=${space.portrait}`}
                alt={t.space.portraitAlt(space.name)}
                width={PORTRAIT_SIDE}
                height={PORTRAIT_SIDE}
                style={{ display: "block", width: 112, height: 112, objectFit: "cover" }}
              />
            ) : (
              <div
                aria-hidden="true"
                style={{
                  width: 112,
                  height: 112,
                  boxSizing: "border-box",
                  border: "2px dashed #6b6259",
                }}
              />
            )}
            <form
              method="post"
              action="/api/portrait"
              encType="multipart/form-data"
              style={{ flex: "1 1 260px", minWidth: 0 }}
            >
              <label>
                {t.me.portrait}
                <input
                  style={{ ...field, padding: "11px 12px", margin: "10px 0 12px" }}
                  type="file"
                  name="portrait"
                  accept={PORTRAIT_ACCEPT}
                  required
                />
              </label>
              <button style={ghost} type="submit">
                {t.me.portraitUpload}
              </button>
            </form>
          </div>
          <p style={{ ...hint, margin: "14px 0 0" }}>{t.me.portraitHint(PORTRAIT_UPLOAD_MAX_MB)}</p>
          {query.portrait === "saved" ? <p>{t.me.portraitSaved}</p> : null}
          {query.portrait === "removed" ? <p>{t.me.portraitRemoved}</p> : null}
          {space.portrait ? (
            <form method="post" action="/api/portrait/remove" style={{ margin: "6px 0 0" }}>
              <button type="submit" style={{ ...plain, padding: "11px 0" }}>
                {t.me.portraitRemove}
              </button>
            </form>
          ) : null}
        </section>
      ) : null}
      {space ? (
        <section id="intent" style={{ margin: "0 0 40px" }}>
          <p style={{ margin: "0 0 10px", fontSize: 22, fontWeight: 700 }}>{t.intent.title}</p>
          {query.intent === "written" ? <p>{t.intent.written}</p> : null}
          {query.intent === "closed" ? <p>{t.intent.closed}</p> : null}
          {query.intent === "removed" ? <p>{t.intent.removed}</p> : null}
          {intent ? (
            <>
              <p style={{ margin: 0, fontSize: 21, lineHeight: 1.35, fontWeight: 600 }}>
                {intent.body}
              </p>
              <p style={{ ...hint, margin: "6px 0 0" }}>
                {t.intent.by(formatDay(intent.dueOn, locale))}
                {isOverdue(intent.dueOn) ? ` · ${t.intent.overdue}` : ""}
              </p>
              <details style={{ margin: "6px 0 0" }}>
                <summary style={more}>{t.intent.close}</summary>
                <form method="post" action="/api/intent/close" style={{ margin: "12px 0 0" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44 }}>
                    <input type="radio" name="outcome" value="done" required />{" "}
                    {t.intent.outcomeDone}
                  </label>
                  <label style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44 }}>
                    <input type="radio" name="outcome" value="left" required />{" "}
                    {t.intent.outcomeLeft}
                  </label>
                  <label style={{ display: "block", margin: "12px 0 0" }}>
                    {t.intent.note}
                    <textarea
                      style={{ ...field, minHeight: 80 }}
                      name="note"
                      maxLength={OUTCOME_NOTE_MAX}
                    />
                  </label>
                  <button style={ghost} type="submit">
                    {t.intent.closeButton}
                  </button>
                </form>
                <form method="post" action="/api/intent/remove" style={{ margin: "16px 0 0" }}>
                  <input type="hidden" name="id" value={intent.id} />
                  <button type="submit" style={plain}>
                    {t.intent.remove}
                  </button>
                </form>
              </details>
            </>
          ) : (
            <form method="post" action="/api/intent">
              <label>
                {t.intent.what}
                <input style={field} name="body" maxLength={INTENT_MAX} required />
              </label>
              <p style={hint}>{t.intent.whatHint(INTENT_MAX)}</p>
              <label>
                {t.intent.when}
                <input style={field} type="date" name="due" min={today} required />
              </label>
              <button style={ghost} type="submit">
                {t.intent.save}
              </button>
              <p style={{ ...hint, margin: "14px 0 0" }}>{t.intent.once}</p>
            </form>
          )}
          {pastIntents.length > 0 ? (
            <details style={{ margin: "6px 0 0" }}>
              <summary style={more}>{t.intent.past}</summary>
              <ul style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
                {pastIntents.map((past) => (
                  <li key={past.id} style={{ padding: "12px 0", borderTop: "1px solid #3a342e" }}>
                    <p style={{ margin: 0 }}>{past.body}</p>
                    <p style={{ ...hint, margin: "4px 0 6px" }}>
                      {t.intent.by(formatDay(past.dueOn, locale))} ·{" "}
                      {past.outcome === "done" ? t.intent.done : t.intent.left}
                      {past.outcomeNote ? `: ${past.outcomeNote}` : ""}
                    </p>
                    <form method="post" action="/api/intent/remove">
                      <input type="hidden" name="id" value={past.id} />
                      <button type="submit" style={plain}>
                        {t.intent.remove}
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}
        </section>
      ) : null}
      {space ? (
        <section id="new">
          <form method="post" action="/api/events">
            <label>
              {t.me.quick}
              <input style={field} name="title" maxLength={TITLE_MAX} required />
            </label>
            {intent ? (
              <label
                style={{ display: "flex", alignItems: "center", gap: 10, margin: "-6px 0 12px" }}
              >
                <input type="checkbox" name="step" /> {t.intent.step}
              </label>
            ) : null}
            <details style={{ margin: "-6px 0 16px" }}>
              <summary style={more}>{t.me.quickMore}</summary>
              <div style={{ margin: "12px 0 0" }}>
                <label>
                  {t.common.day}
                  <input style={field} type="date" name="day" defaultValue={today} required />
                </label>
                <label>
                  {t.common.details}
                  <textarea style={{ ...field, minHeight: 110 }} name="body" maxLength={BODY_MAX} />
                </label>
                <label style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <input type="checkbox" name="only_me" /> {t.me.onlyMe}
                </label>
              </div>
            </details>
            <button style={button} type="submit">
              {t.me.addEvent}
            </button>
          </form>
          {added ? <p>{t.me.added}</p> : null}
        </section>
      ) : null}
      {space ? (
        <section id="page">
          <h2 style={sectionTitle}>{t.me.profileTitle}</h2>
          <form method="post" action="/api/space">
            {name}
            <label>
              {t.me.tagline}
              <input
                style={field}
                name="tagline"
                defaultValue={space.tagline}
                maxLength={TAGLINE_MAX}
              />
            </label>
            <p style={hint}>{t.me.taglineHint(TAGLINE_MAX)}</p>
            <label>
              {t.common.place}
              <PlaceField initialLabel={space.place} initialId={space.placeId ?? ""} />
            </label>
            <p style={hint}>{t.me.placeHint}</p>
            <label>
              {t.me.skills}
              <textarea
                style={{ ...field, minHeight: 90 }}
                name="skills"
                defaultValue={space.skills.join(", ")}
              />
            </label>
            <p style={hint}>{t.me.skillsHint(MAX_SKILLS)}</p>
            <label>
              {t.me.about}
              <textarea
                style={{ ...field, minHeight: 150 }}
                name="about"
                defaultValue={space.about}
                maxLength={1000}
              />
            </label>
            {look}
            <fieldset style={{ border: 0, padding: 0, margin: "0 0 30px", minWidth: 0 }}>
              <legend style={{ padding: 0, margin: "0 0 10px" }}>{t.wall.setting}</legend>
              {WALL_SETTINGS.map((setting) => (
                <label
                  key={setting}
                  style={{ display: "flex", alignItems: "center", gap: 12, minHeight: 44 }}
                >
                  <input
                    type="radio"
                    name="wall"
                    value={setting}
                    defaultChecked={space.wall === setting}
                    style={{
                      width: 20,
                      height: 20,
                      margin: 0,
                      accentColor: "#ff4a1c",
                      flex: "none",
                    }}
                  />
                  {t.wall.settings[setting]}
                </label>
              ))}
              <p style={{ ...hint, margin: "10px 0 0" }}>{t.wall.settingHint}</p>
            </fieldset>
            <details open={addressProblem} style={{ margin: "0 0 26px" }}>
              <summary style={more}>{t.me.addressChange}</summary>
              <div style={{ margin: "12px 0 0" }}>{address}</div>
            </details>
            <button style={button} type="submit">
              {t.me.save}
            </button>
          </form>
        </section>
      ) : null}
      {space ? (
        <section id="chronology">
          <h2 style={sectionTitle}>{t.me.latest}</h2>
          {events.length > 0 ? (
            <Timeline
              events={events.slice(0, LATEST)}
              action={(event) => (
                <form method="post" action="/api/events/delete" style={{ margin: "10px 0 0" }}>
                  <input type="hidden" name="id" value={event.id} />
                  <button type="submit" style={plain}>
                    {t.common.remove}
                  </button>
                </form>
              )}
            />
          ) : (
            <p style={{ ...hint, margin: 0 }}>{t.me.chronologyHint}</p>
          )}
          <p style={{ margin: "26px 0 0" }}>
            <a href="/me/chronology">{t.me.allChronology}</a>
          </p>
          {space.wall === "off" ? null : (
            <p style={{ margin: "14px 0 0" }}>
              <a href={`/${space.handle}#wall`}>{t.wall.mine}</a>
              {wallNews ? <span style={{ color: "#ff4a1c" }}> · {t.wall.news}</span> : null}
            </p>
          )}
          <p style={{ margin: "14px 0 0" }}>
            <a href="/me/circle">{t.circle.title}</a>
            {waits ? <span style={{ color: "#ff4a1c" }}> · {t.circle.waiting}</span> : null}
          </p>
          <p style={{ margin: "14px 0 0" }}>
            <a href="/communities/new">{t.me.startCommunity}</a>
          </p>
        </section>
      ) : null}
      <section id="account">
        <h2 style={sectionTitle}>{t.me.accountTitle}</h2>
        <p style={{ ...rowHint, margin: "-12px 0 28px" }}>{t.me.signedInAs(user.email)}</p>
        <div id="settings" style={row}>
          <h3 style={rowTitle}>{t.me.emails}</h3>
          {settings ? <p style={rowHint}>{t.me.settingsSaved}</p> : null}
          <form method="post" action="/api/settings">
            <label style={check}>
              <input
                type="checkbox"
                name="notify"
                defaultChecked={me?.notify ?? true}
                style={checkbox}
              />
              {t.me.notify}
            </label>
            <button style={ghost} type="submit">
              {t.me.saveSettings}
            </button>
          </form>
        </div>
        <PasskeyAdd
          count={passkeys}
          text={t.passkey}
          title={t.me.passkeysTitle}
          frame={row}
          titleStyle={rowTitle}
          buttonStyle={ghost}
        />
        <div id="data" style={row}>
          <h3 style={rowTitle}>{t.me.dataTitle}</h3>
          <p style={rowHint}>{t.me.dataHint}</p>
          <form method="post" action="/api/export">
            <button style={ghost} type="submit">
              {t.me.dataDownload}
            </button>
          </form>
        </div>
        <div style={row}>
          <form method="post" action="/api/auth/logout">
            <button style={ghost} type="submit">
              {t.me.signOut}
            </button>
          </form>
        </div>
        <details
          id="delete"
          open={problem === "confirm"}
          style={{ ...row, paddingTop: 19, borderTop: "1px solid rgba(255, 74, 28, 0.5)" }}
        >
          <summary
            style={{ ...rowTitle, color: danger, cursor: "pointer", margin: 0, padding: "9px 0" }}
          >
            {t.me.deleteTitle}
          </summary>
          {problem === "confirm" ? (
            <p style={{ color: danger, margin: "14px 0 0" }}>{t.me.deleteProblem}</p>
          ) : null}
          <p style={{ ...rowHint, margin: "14px 0 18px" }}>
            {t.me.deleteWhat} <a href="#data">{t.me.deleteFirst}</a>
          </p>
          <form method="post" action="/api/account/delete">
            <label>
              {space ? t.me.deleteTypeHandle : t.me.deleteTypeEmail}{" "}
              <code style={chip}>{space ? space.handle : user.email}</code>
              <input
                style={field}
                name="confirm"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                required
              />
            </label>
            <button style={{ ...button, background: danger, borderColor: danger }} type="submit">
              {t.me.deleteButton}
            </button>
          </form>
        </details>
      </section>
    </Screen>
  );
}
