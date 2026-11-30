import { defineMigration } from '@buffcore/db';

// Written by hand (C-075): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for the entity, and the package's tests round-trip it.
export default defineMigration({
  name: '0004-ai-dial',
  up: `create table "knowledge_dial" ("id" uuid not null, "account_id" uuid not null, "kind" text not null, "setting" text not null, "locked" boolean not null default false, "threshold" int not null default 90, "changed_by" uuid null, "changed_at" timestamptz null, primary key ("id"));
create index "knowledge_dial_account_id_index" on "knowledge_dial" ("account_id");
alter table "knowledge_dial" add constraint "knowledge_dial_account_kind_unique" unique ("account_id", "kind");
alter table "knowledge_dial" add constraint "knowledge_dial_kind_check" check ("kind" in ('spam', 'notification', 'sales-lead', 'support', 'candidate', 'personal', 'billing', 'angry', 'press', 'legal', 'minor', 'remember'));
alter table "knowledge_dial" add constraint "knowledge_dial_setting_check" check ("setting" in ('off', 'suggest', 'ask', 'alone'));`,
  down: `drop table if exists "knowledge_dial" cascade;`,
});
