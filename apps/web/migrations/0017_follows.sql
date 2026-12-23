-- Following: one capsule follows another, one-sidedly. Two capsules that follow each other are in
-- each other's circle. Nothing is counted for show: there are no follower numbers (ADR 0003, 0016).
create table follows (
  follower_id uuid not null references spaces (id) on delete cascade,
  followed_id uuid not null references spaces (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index follows_followed_idx on follows (followed_id, created_at);
