import { notFound, redirect } from "next/navigation";
import { BODY_MAX, TITLE_MAX } from "@/chronology/rules";
import { ownTimeline } from "@/chronology/store";
import { authEnabled } from "@/identity/config";
import { countPasskeys } from "@/identity/passkeys";
import { currentUser } from "@/identity/session";
import { recipient, rememberLocale } from "@/identity/settings";
import { getT } from "@/i18n/server";
import { checkLevel, LEVELS } from "@/snapshots/rules";
import { levelTitle, SPIRAL_TITLE_MAX } from "@/spiral/rules";
import { spiralOf } from "@/spiral/store";
import { PORTRAIT_ACCEPT, PORTRAIT_SIDE, PORTRAIT_UPLOAD_MAX_MB } from "@/spaces/portrait";
import { HANDLE_FIELD_PATTERN, MAX_SKILLS, TAGLINE_MAX } from "@/spaces/rules";
import { findSpaceByUser } from "@/spaces/store";
import { DEFAULT_THEME, THEME_IDS, THEMES } from "@/spaces/themes";
import { LevelSelect } from "../level-select";
import { SpiralView } from "../spiral";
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

export default async function Me({
  searchParams,
}: {
  searchParams: Promise<{
    problem?: string;
    saved?: string;
    added?: string;
    settings?: string;
    level?: string;
    spiral?: string;
    portrait?: string;
  }>;
}) {
  if (!authEnabled()) notFound();
  const user = await currentUser();
  if (!user) redirect("/login");
  const [space, query, passkeys, events, me, spiral, { locale, t }] = await Promise.all([
    findSpaceByUser(user.id),
    searchParams,
    countPasskeys(user.id),
    ownTimeline(user.id),
    recipient(user.id),
    spiralOf({ userId: user.id }, "owner"),
    getT(),
  ]);
  const { problem, saved, added, settings } = query;
  // A level picked in the spiral narrows the chronology and is the level of the next entry.
  const level = checkLevel(query.level);
  const shown = level ? events.filter((event) => event.level === level) : events;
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
    "portrait-empty": t.me.problemPortraitEmpty,
    "portrait-size": t.me.problemPortraitSize(PORTRAIT_UPLOAD_MAX_MB),
    "portrait-type": t.me.problemPortraitType,
  };
  const today = new Date().toISOString().slice(0, 10);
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
      <form method="post" action="/api/space">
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
        <label>
          {t.common.name}
          <input
            style={field}
            name="name"
            defaultValue={space?.name ?? ""}
            maxLength={80}
            required
          />
        </label>
        <label>
          {t.me.tagline}
          <input
            style={field}
            name="tagline"
            defaultValue={space?.tagline ?? ""}
            maxLength={TAGLINE_MAX}
          />
        </label>
        <p style={hint}>{t.me.taglineHint(TAGLINE_MAX)}</p>
        <label>
          {t.common.place}
          <PlaceField initialLabel={space?.place ?? ""} initialId={space?.placeId ?? ""} />
        </label>
        <p style={hint}>{t.me.placeHint}</p>
        <label>
          {t.me.skills}
          <textarea
            style={{ ...field, minHeight: 90 }}
            name="skills"
            defaultValue={space?.skills.join(", ") ?? ""}
          />
        </label>
        <p style={hint}>{t.me.skillsHint(MAX_SKILLS)}</p>
        <label>
          {t.me.about}
          <textarea
            style={{ ...field, minHeight: 150 }}
            name="about"
            defaultValue={space?.about ?? ""}
            maxLength={1000}
          />
        </label>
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
        <button style={button} type="submit">
          {space ? t.me.save : t.me.create}
        </button>
      </form>
      {space && spiral ? (
        <section id="spiral">
          <h2 style={sectionTitle}>{t.spiral.ownTitle}</h2>
          <p style={hint}>{t.spiral.ownLead}</p>
          {query.spiral === "saved" ? <p>{t.spiral.saved}</p> : null}
          <SpiralView
            spiral={spiral}
            t={t}
            current={level}
            href={(pick) => (pick ? `/me?level=${pick}#chronology` : "/me#chronology")}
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
      {space ? (
        <section id="chronology">
          <h2 style={sectionTitle}>{t.me.chronology}</h2>
          <p style={hint}>{t.me.chronologyHint}</p>
          {added ? <p>{t.me.added}</p> : null}
          <form method="post" action="/api/events" style={{ margin: "22px 0 44px" }}>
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
            <label style={{ display: "flex", alignItems: "center", gap: 10, margin: "0 0 22px" }}>
              <input type="checkbox" name="only_me" /> {t.me.onlyMe}
            </label>
            <button style={button} type="submit">
              {t.me.addEvent}
            </button>
          </form>
          {level ? (
            <p style={hint}>
              {t.spiral.filtered(levelTitle(spiral?.levels, level, t.snapshots.levels))}{" "}
              <a href="/me#chronology">{t.spiral.all}</a>
            </p>
          ) : null}
          <Timeline
            events={shown}
            action={(event) => (
              <form method="post" action="/api/events/delete" style={{ margin: "10px 0 0" }}>
                <input type="hidden" name="id" value={event.id} />
                <button type="submit" style={plain}>
                  {t.common.remove}
                </button>
              </form>
            )}
          />
        </section>
      ) : null}
      {space ? (
        <p style={{ margin: "44px 0 0" }}>
          <a href="/communities/new">{t.me.startCommunity}</a>
        </p>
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
