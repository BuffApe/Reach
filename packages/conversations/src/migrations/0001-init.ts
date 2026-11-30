import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0001-init',
  up: `create table "conversations_thread" ("id" uuid not null, "account_id" uuid not null, "line_id" uuid not null, "peer" text not null, "person_id" uuid null, "status" text not null default 'open', "snoozed_until" timestamptz null, "created_at" timestamptz not null, primary key ("id"));
create index "conversations_thread_account_id_index" on "conversations_thread" ("account_id");
create index "conversations_thread_person_id_index" on "conversations_thread" ("person_id");
alter table "conversations_thread" add constraint "conversations_thread_line_peer_unique" unique ("account_id", "line_id", "peer");
create table "conversations_item" ("id" uuid not null, "account_id" uuid not null, "thread_id" uuid not null, "kind" text not null, "direction" text not null, "body" text not null default '', "reference" text null, "at" timestamptz not null, primary key ("id"));
create index "conversations_item_account_id_index" on "conversations_item" ("account_id");
create index "conversations_item_thread_id_index" on "conversations_item" ("thread_id");
alter table "conversations_item" add constraint "conversations_item_reference_unique" unique ("account_id", "reference");
create table "conversations_holder" ("id" uuid not null, "account_id" uuid not null, "thread_id" uuid not null, "member_id" uuid not null, "since" timestamptz not null, primary key ("id"));
create index "conversations_holder_account_id_index" on "conversations_holder" ("account_id");
create index "conversations_holder_member_id_index" on "conversations_holder" ("member_id");
alter table "conversations_holder" add constraint "conversations_holder_thread_unique" unique ("thread_id");
create table "conversations_note" ("id" uuid not null, "account_id" uuid not null, "thread_id" uuid not null, "author_id" uuid not null, "text" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "conversations_note_account_id_index" on "conversations_note" ("account_id");
create index "conversations_note_thread_id_index" on "conversations_note" ("thread_id");
alter table "conversations_thread" add constraint "conversations_thread_status_check" check ("status" in ('open', 'done'));
alter table "conversations_item" add constraint "conversations_item_kind_check" check ("kind" in ('message', 'call', 'voicemail', 'ai_action'));
alter table "conversations_item" add constraint "conversations_item_direction_check" check ("direction" in ('in', 'out'));`,
  down: `drop table if exists "conversations_thread" cascade;
drop table if exists "conversations_item" cascade;
drop table if exists "conversations_holder" cascade;
drop table if exists "conversations_note" cascade;`,
});
