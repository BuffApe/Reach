import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0006-ai-cost',
  up: `create table "reach_ai_cost" ("id" uuid not null, "account_id" uuid not null, "reference" text not null, "micros" int not null, "created_at" timestamptz not null, primary key ("id"));
create index "reach_ai_cost_account_id_index" on "reach_ai_cost" ("account_id");
alter table "reach_ai_cost" add constraint "reach_ai_cost_account_id_reference_unique" unique ("account_id", "reference");
alter table "reach_balance_entry" drop constraint "reach_balance_entry_what_check";
alter table "reach_balance_entry" add constraint "reach_balance_entry_what_check" check ("what" in ('starter', 'site', 'firstEmail', 'ownSend', 'update', 'topup', 'ai'));`,
  down: `drop table if exists "reach_ai_cost" cascade;
alter table "reach_balance_entry" drop constraint "reach_balance_entry_what_check";
alter table "reach_balance_entry" add constraint "reach_balance_entry_what_check" check ("what" in ('starter', 'site', 'firstEmail', 'ownSend', 'update', 'topup'));`,
});
