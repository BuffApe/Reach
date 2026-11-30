import { defineMigration } from '@buffcore/db';

// Written by hand (C-022): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for the three AI entities, and the package's tests round-trip it.
export default defineMigration({
  name: '0009-ai',
  up: `create table "conversations_ai_decision" ("id" uuid not null, "account_id" uuid not null, "thread_id" uuid not null, "item_id" uuid not null, "purpose" text not null default 'decide', "chosen" text not null, "options" jsonb not null, "confidence" int not null, "why" text not null default '', "needs_reply" boolean not null default true, "filed" boolean not null default false, "cost_micros" int not null default 0, "at" timestamptz not null, primary key ("id"));
create index "conversations_ai_decision_account_id_index" on "conversations_ai_decision" ("account_id");
create index "conversations_ai_decision_thread_id_index" on "conversations_ai_decision" ("thread_id");
alter table "conversations_ai_decision" add constraint "conversations_ai_decision_item_unique" unique ("item_id");
alter table "conversations_ai_decision" add constraint "conversations_ai_decision_chosen_check" check ("chosen" in ('sales-lead', 'billing', 'support', 'angry', 'press', 'candidate', 'personal', 'notification', 'spam'));
create table "conversations_ai_draft" ("id" uuid not null, "account_id" uuid not null, "thread_id" uuid not null, "item_id" uuid not null, "purpose" text not null default 'write', "body" text not null default '', "confidence" int not null, "why" text not null default '', "follow_up" boolean not null default false, "cost_micros" int not null default 0, "at" timestamptz not null, "used_at" timestamptz null, "sent_at" timestamptz null, "remembered_at" timestamptz null, "away_at" timestamptz null, primary key ("id"));
create index "conversations_ai_draft_account_id_index" on "conversations_ai_draft" ("account_id");
create index "conversations_ai_draft_thread_id_index" on "conversations_ai_draft" ("thread_id");
alter table "conversations_ai_draft" add constraint "conversations_ai_draft_item_unique" unique ("item_id");
create table "conversations_ai_suggestion" ("id" uuid not null, "account_id" uuid not null, "thread_id" uuid not null, "item_id" uuid not null, "member_id" uuid not null, "confidence" int not null, "why" text not null default '', "answer" text not null default 'open', "answered_by" uuid null, "at" timestamptz not null, primary key ("id"));
create index "conversations_ai_suggestion_account_id_index" on "conversations_ai_suggestion" ("account_id");
create index "conversations_ai_suggestion_thread_id_index" on "conversations_ai_suggestion" ("thread_id");
alter table "conversations_ai_suggestion" add constraint "conversations_ai_suggestion_item_unique" unique ("item_id");
alter table "conversations_ai_suggestion" add constraint "conversations_ai_suggestion_answer_check" check ("answer" in ('open', 'yes', 'no', 'mine'));`,
  down: `drop table if exists "conversations_ai_suggestion" cascade;
drop table if exists "conversations_ai_draft" cascade;
drop table if exists "conversations_ai_decision" cascade;`,
});
