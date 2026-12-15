import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  confirmsDeletion,
  EXPORTED,
  exportFileName,
  LEFT_OUT,
  tablesReferringToPeople,
} from "./rules";

const MIGRATIONS = join(__dirname, "..", "..", "migrations");

describe("the download of one's own data", () => {
  it("covers every table that refers to a person, or says why it leaves it out", () => {
    const sql = readdirSync(MIGRATIONS)
      .filter((name) => name.endsWith(".sql"))
      .sort()
      .map((name) => readFileSync(join(MIGRATIONS, name), "utf8"))
      .join("\n");
    const found = tablesReferringToPeople(sql);
    expect(found).toContain("events");
    expect(found).toContain("spiral_titles");
    const missing = found.filter((table) => !(table in EXPORTED) && !(table in LEFT_OUT));
    expect(missing, "add these tables to EXPORTED or LEFT_OUT in src/account/rules.ts").toEqual([]);
  });

  it("never lists a table both as exported and as left out", () => {
    expect(Object.keys(EXPORTED).filter((table) => table in LEFT_OUT)).toEqual([]);
  });
});

describe("tablesReferringToPeople", () => {
  it("finds a table created with a reference to a person, or given one later", () => {
    const sql = `
create table notes (
  id uuid primary key,
  owner uuid references users (id) -- the writer
);
create table tags (
  id uuid primary key,
  name text
);
create table things (
  id uuid primary key
);
alter table things add column space_id uuid references spaces (id);
-- create table ghosts ( id uuid references users (id) );
`;
    expect(tablesReferringToPeople(sql)).toEqual(["notes", "things"]);
  });
});

describe("exportFileName", () => {
  it("names the file after the capsule and the day", () => {
    const day = new Date("2026-12-15T07:30:00Z");
    expect(exportFileName("pavel", day)).toBe("areopagus-pavel-2026-12-15.json");
    expect(exportFileName("Anna_Maria", day)).toBe("areopagus-anna-maria-2026-12-15.json");
    expect(exportFileName(undefined, day)).toBe("areopagus-account-2026-12-15.json");
    expect(exportFileName("__", day)).toBe("areopagus-account-2026-12-15.json");
  });
});

describe("confirmsDeletion", () => {
  const withCapsule = { handle: "Pavel", email: "p@example.org" };
  const without = { handle: undefined, email: "p@example.org" };

  it("takes the address of the capsule, however it was copied", () => {
    for (const typed of [
      "pavel",
      " Pavel ",
      "@pavel",
      "areopagus.world/pavel",
      "https://areopagus.world/pavel",
    ]) {
      expect(confirmsDeletion(typed, withCapsule), typed).toBe(true);
    }
  });

  it("refuses anything else, the e-mail address included when there is a capsule", () => {
    for (const typed of ["", "  ", "pave", "pavel2", "p@example.org", "areopagus.world/other"]) {
      expect(confirmsDeletion(typed, withCapsule), typed).toBe(false);
    }
    expect(confirmsDeletion(null, withCapsule)).toBe(false);
  });

  it("takes the e-mail address when there is no capsule", () => {
    expect(confirmsDeletion(" P@Example.org ", without)).toBe(true);
    expect(confirmsDeletion("pavel", without)).toBe(false);
  });
});
