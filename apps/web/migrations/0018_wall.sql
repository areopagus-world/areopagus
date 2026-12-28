-- The wall of a capsule: short notes other people leave on its page. Who may write is the owner's
-- setting: the circle (the default), anyone with a capsule, or nobody (ADR 0017).
alter table spaces
  add column wall text not null default 'circle' check (wall in ('circle', 'capsules', 'off'));

create table wall_notes (
  id uuid primary key default gen_random_uuid(),
  -- whose wall the note is on
  space_id uuid not null references spaces (id) on delete cascade,
  -- the capsule that wrote it
  author_id uuid not null references spaces (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 500),
  created_at timestamptz not null default now(),
  hidden_at timestamptz,
  hidden_note text
);
create index wall_notes_wall_idx on wall_notes (space_id, created_at desc);
create index wall_notes_author_idx on wall_notes (author_id, created_at desc);

-- A note can be reported like any other thing a person published.
alter table reports drop constraint reports_kind_check;
alter table reports add constraint reports_kind_check
  check (kind in ('space', 'community', 'event', 'question', 'answer', 'note'));
