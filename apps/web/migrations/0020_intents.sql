-- The intent of a capsule: one line that says what its person wants to change in their place, and
-- the day by which. A capsule of time holds the past (the chronology), the present and the
-- future; this is the future. An intent is written once and is not rewritten: it is closed, as
-- done or as left, and a new one may follow (ADR 0018).
create table intents (
  id uuid primary key default gen_random_uuid(),
  space_id uuid not null references spaces (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 200),
  due_on date not null,
  -- the place of the capsule on the day the intent was written
  place_id bigint references places (id),
  created_at timestamptz not null default now(),
  closed_at timestamptz,
  outcome text check (outcome in ('done', 'left')),
  outcome_note text not null default '' check (char_length(outcome_note) <= 300),
  hidden_at timestamptz,
  hidden_note text,
  check ((closed_at is null) = (outcome is null))
);
-- One open intent per capsule: a person holds one thing in view at a time.
create unique index intents_open_idx on intents (space_id) where closed_at is null;
create index intents_place_idx on intents (place_id, created_at desc) where closed_at is null;

-- Those who stand with an intent: capsules that said "I am with you". Never counted for show.
create table intent_companions (
  intent_id uuid not null references intents (id) on delete cascade,
  space_id uuid not null references spaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (intent_id, space_id)
);
create index intent_companions_space_idx on intent_companions (space_id);

-- An entry of the chronology may be a step towards the intent that was open when it was written.
alter table events add column intent_id uuid references intents (id) on delete set null;
create index events_intent_idx on events (intent_id) where intent_id is not null;

-- An intent can be reported like any other thing a person published.
alter table reports drop constraint reports_kind_check;
alter table reports add constraint reports_kind_check
  check (kind in ('space', 'community', 'event', 'question', 'answer', 'note', 'intent'));
