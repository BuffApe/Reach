import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0004-reply-link',
  up: `create table "conversations_reply_link" ("id" uuid not null, "account_id" uuid not null, "message_id" uuid not null, "answered_id" uuid not null, "peer" text not null, "update_id" uuid null, "thread_id" uuid null, "person_id" uuid null, "kind" text not null, "words" text not null default '', "at" timestamptz not null, primary key ("id"));
create index "conversations_reply_link_account_id_index" on "conversations_reply_link" ("account_id");
create index "conversations_reply_link_update_id_index" on "conversations_reply_link" ("update_id");
create index "conversations_reply_link_thread_id_index" on "conversations_reply_link" ("thread_id");
alter table "conversations_reply_link" add constraint "conversations_reply_link_message_unique" unique ("account_id", "message_id");
alter table "conversations_reply_link" add constraint "conversations_reply_link_kind_check" check ("kind" in ('unsubscribe', 'stop', 'conversation'));`,
  down: `drop table if exists "conversations_reply_link" cascade;`,
});
