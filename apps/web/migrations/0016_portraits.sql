-- The portrait of a capsule: one small picture written by the app itself (512 px square, WebP),
-- never the file as a person sent it. It is kept next to the capsule, so it is in the nightly
-- copies and goes when the capsule or the account goes (ADR 0015).
create table space_portraits (
  space_id uuid primary key references spaces (id) on delete cascade,
  image bytea not null check (octet_length(image) between 1 and 262144),
  mime text not null check (mime = 'image/webp'),
  width smallint not null check (width between 1 and 2048),
  height smallint not null check (height between 1 and 2048),
  updated_at timestamptz not null default now()
);
