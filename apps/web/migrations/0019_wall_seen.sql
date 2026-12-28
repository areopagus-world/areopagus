-- When the owner of a capsule last opened their wall. A note written by someone else after that
-- moment is news: the owner's page says so, and the first such note sends one e-mail (ADR 0017).
alter table spaces add column wall_seen_at timestamptz not null default now();
