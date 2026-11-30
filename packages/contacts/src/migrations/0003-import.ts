import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0003-import',
  up: `create table "contacts_import_job" ("id" uuid not null, "account_id" uuid not null, "source" text not null, "file_name" text not null default '', "headers" jsonb not null, "mapping" jsonb not null, "tag" text not null default '', "status" text not null, "answer" text null, "where_note" text not null default '', "agreed" int not null default 0, "waiting" int not null default 0, "created_at" timestamptz not null, "done_at" timestamptz null, primary key ("id"));
create index "contacts_import_job_account_id_index" on "contacts_import_job" ("account_id");
create table "contacts_import_row" ("id" uuid not null, "account_id" uuid not null, "job_id" uuid not null, "row_number" int not null, "cells" jsonb not null, "contact_id" uuid null, "problem" text null, primary key ("id"));
create index "contacts_import_row_account_id_index" on "contacts_import_row" ("account_id");
create index "contacts_import_row_job_id_index" on "contacts_import_row" ("job_id");
alter table "contacts_import_job" add constraint "contacts_import_job_source_check" check ("source" in ('spreadsheet', 'stripe', 'events', 'signup'));
alter table "contacts_import_job" add constraint "contacts_import_job_status_check" check ("status" in ('matching', 'running', 'done'));
alter table "contacts_import_job" add constraint "contacts_import_job_answer_check" check ("answer" in ('yes', 'unsure'));
alter table "contacts_import_row" add constraint "contacts_import_row_problem_check" check ("problem" in ('noEmail', 'notAnEmail'));`,
  down: `drop table if exists "contacts_import_job" cascade;
drop table if exists "contacts_import_row" cascade;`,
});
