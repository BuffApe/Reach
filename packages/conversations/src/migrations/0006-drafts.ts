import { defineMigration } from '@buffcore/db';

// Written by hand (C-111): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for the new table and columns, and the package's tests round-trip it.
export default defineMigration({
  name: '0006-drafts',
  up: `create table "conversations_draft" ("id" uuid not null, "account_id" uuid not null, "author_id" uuid not null, "thread_id" uuid null, "forward_of" uuid null, "line_id" uuid null, "to" jsonb not null, "cc" jsonb not null, "bcc" jsonb not null, "subject" text not null default '', "body" text not null default '', "files" jsonb not null, "started_on" text not null default 'computer', "send_at" timestamptz null, "remind_at" timestamptz null, "updated_at" timestamptz not null, primary key ("id"));
create index "conversations_draft_account_id_index" on "conversations_draft" ("account_id");
create index "conversations_draft_author_id_index" on "conversations_draft" ("author_id");
alter table "conversations_draft" add constraint "conversations_draft_started_on_check" check ("started_on" in ('phone', 'tablet', 'computer'));
alter table "conversations_item" add column "author_id" uuid null;
alter table "conversations_item" add column "subject" text null;
alter table "conversations_item" add column "copies" jsonb null;
create index "conversations_item_author_id_index" on "conversations_item" ("author_id");
alter table "conversations_thread" add column "forwarded_from" uuid null;`,
  down: `alter table "conversations_thread" drop column "forwarded_from";
drop index "conversations_item_author_id_index";
alter table "conversations_item" drop column "copies";
alter table "conversations_item" drop column "subject";
alter table "conversations_item" drop column "author_id";
drop table if exists "conversations_draft" cascade;`,
});
