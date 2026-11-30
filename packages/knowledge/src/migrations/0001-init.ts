import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0001-init',
  up: `create table "knowledge_answer" ("id" uuid not null, "account_id" uuid not null, "question" text not null, "reply" text not null, "source_thread" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "knowledge_answer_account_id_index" on "knowledge_answer" ("account_id");
create table "knowledge_document" ("id" uuid not null, "account_id" uuid not null, "kind" text not null, "title" text not null, "text" text not null, "source" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "knowledge_document_account_id_index" on "knowledge_document" ("account_id");
create table "knowledge_memory" ("id" uuid not null, "account_id" uuid not null, "subject_id" uuid not null, "text" text not null, "source" text not null, "edited" boolean not null default false, "created_at" timestamptz not null, primary key ("id"));
create index "knowledge_memory_account_id_index" on "knowledge_memory" ("account_id");
create index "knowledge_memory_subject_id_index" on "knowledge_memory" ("subject_id");
alter table "knowledge_document" add constraint "knowledge_document_kind_check" check ("kind" in ('website', 'price', 'policy', 'tone'));`,
  down: `drop table if exists "knowledge_answer" cascade;
drop table if exists "knowledge_document" cascade;
drop table if exists "knowledge_memory" cascade;`,
});
