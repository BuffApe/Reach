import { defineMigration } from '@buffcore/db';

// Written by hand (C-032): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for the entity, and the package's tests round-trip it.
export default defineMigration({
  name: '0003-ai-action',
  up: `create table "knowledge_ai_action" ("id" uuid not null, "account_id" uuid not null, "kind" text not null, "enabled" boolean not null, "member_id" uuid not null, "at" timestamptz not null, primary key ("id"));
create index "knowledge_ai_action_account_id_index" on "knowledge_ai_action" ("account_id");
alter table "knowledge_ai_action" add constraint "knowledge_ai_action_kind_check" check ("kind" in ('switch'));`,
  down: `drop table if exists "knowledge_ai_action" cascade;`,
});
