-- A capsule gets one line about its person, shown under the name, and a look picked from a short
-- list kept in the code (src/spaces/themes.ts). The look is a name, never colours or code that a
-- person typed (ADR 0006); a name the code no longer knows falls back to the default look.
alter table spaces add column tagline text not null default '' check (char_length(tagline) <= 140);
alter table spaces add column theme text not null default 'night' check (char_length(theme) <= 30);
