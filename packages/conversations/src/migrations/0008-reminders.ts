import { defineMigration } from '@buffcore/db';

// Written by hand (C-116): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for `ReminderEntity`; it needs a round-trip (migrate, migrate
// down, migrate) by a person before it is merged.
export default defineMigration({
  name: '0008-reminders',
  up: `create table "conversations_reminder" ("id" uuid not null, "account_id" uuid not null, "thread_id" uuid not null, "member_id" uuid not null, "item_id" uuid not null, "group_id" uuid not null, "due_at" timestamptz not null, "status" text not null default 'waiting', "done_at" timestamptz null, primary key ("id"));
create index "conversations_reminder_account_id_index" on "conversations_reminder" ("account_id");
create index "conversations_reminder_thread_id_index" on "conversations_reminder" ("thread_id");
create index "conversations_reminder_member_id_index" on "conversations_reminder" ("member_id");
create index "conversations_reminder_group_id_index" on "conversations_reminder" ("group_id");
alter table "conversations_reminder" add constraint "conversations_reminder_status_check" check ("status" in ('waiting', 'back', 'answered', 'cancelled'));`,
  down: `drop table if exists "conversations_reminder" cascade;`,
});
