-- A person may delete their account. The communities they founded stay with their members:
-- the founder becomes empty instead of blocking the deletion.
alter table communities alter column founder_id drop not null;
alter table communities drop constraint communities_founder_id_fkey;
alter table communities add constraint communities_founder_id_fkey
  foreign key (founder_id) references users (id) on delete set null;
