import { defineMigration } from '@buffcore/db';

// Written by hand (C-042, as 0007 and 0008 were): `ape migrate create` needs a database, which the coding
// turn does not have. It only adds, so a release can run it while the one before still reads the tables.
// The package's tests run it up and down.
export default defineMigration({
  name: '0010-forget',
  up: `alter table "contacts_contact" add column "forget_at" timestamptz null;
create table "contacts_forget" ("id" uuid not null, "account_id" uuid not null, "contact_id" uuid null, "asked_by" uuid not null, "asked_at" timestamptz not null, "hold_until" timestamptz not null, "status" text not null default 'waiting', "ended_at" timestamptz null, "removed" jsonb null, "copies" int not null default 0, primary key ("id"));
create index "contacts_forget_account_id_index" on "contacts_forget" ("account_id");
create index "contacts_forget_contact_id_index" on "contacts_forget" ("contact_id");
alter table "contacts_forget" add constraint "contacts_forget_status_check" check ("status" in ('waiting', 'done', 'cancelled', 'failed'));
create table "contacts_kept" ("id" uuid not null, "account_id" uuid not null, "code" text not null, "kept_at" timestamptz not null, primary key ("id"));
create index "contacts_kept_account_id_index" on "contacts_kept" ("account_id");
alter table "contacts_kept" add constraint "contacts_kept_account_id_code_unique" unique ("account_id", "code");`,
  down: `drop table "contacts_kept";
drop table "contacts_forget";
alter table "contacts_contact" drop column "forget_at";`,
});
