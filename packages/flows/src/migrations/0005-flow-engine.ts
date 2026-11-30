import { defineMigration } from '@buffcore/db';

const REASONS = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent'`;

export default defineMigration({
  name: '0005-flow-engine',
  up: `create table "flows_flow" ("id" uuid not null, "account_id" uuid not null, "name" text not null, "trigger" text not null default 'start', "state" text not null, "source" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "flows_flow_account_id_index" on "flows_flow" ("account_id");
alter table "flows_flow" add constraint "flows_flow_state_check" check ("state" in ('draft', 'on', 'paused'));
alter table "flows_flow" add constraint "flows_flow_source_check" check ("source" in ('owner', 'template', 'playbook'));
create table "flows_step" ("id" uuid not null, "account_id" uuid not null, "flow_id" uuid not null, "position" int not null, "kind" text not null, "settings" jsonb not null, primary key ("id"));
create index "flows_step_account_id_index" on "flows_step" ("account_id");
create index "flows_step_flow_id_index" on "flows_step" ("flow_id");
alter table "flows_step" add constraint "flows_step_kind_check" check ("kind" in ('wait', 'decide', 'send'));
alter table "flows_step" add constraint "flows_step_flow_id_position_unique" unique ("flow_id", "position");
create table "flows_run" ("id" uuid not null, "account_id" uuid not null, "flow_id" uuid not null, "subject_kind" text not null, "subject_id" uuid not null, "state" text not null, "position" int not null default 0, "ref" text null, "data" jsonb not null, "started_at" timestamptz not null, "next_at" timestamptz null, "wait_event" text null, "ended_at" timestamptz null, primary key ("id"));
create index "flows_run_account_id_index" on "flows_run" ("account_id");
create index "flows_run_flow_id_index" on "flows_run" ("flow_id");
create index "flows_run_subject_id_index" on "flows_run" ("subject_id");
alter table "flows_run" add constraint "flows_run_subject_kind_check" check ("subject_kind" in ('contact', 'event'));
alter table "flows_run" add constraint "flows_run_state_check" check ("state" in ('running', 'waiting', 'held', 'done', 'ended'));
alter table "flows_run" add constraint "flows_run_flow_id_ref_unique" unique ("flow_id", "ref");
create table "flows_run_step" ("id" uuid not null, "account_id" uuid not null, "run_id" uuid not null, "position" int not null, "kind" text not null, "result" text not null, "reason" text not null, "detail" jsonb not null, "at" timestamptz not null, primary key ("id"));
create index "flows_run_step_account_id_index" on "flows_run_step" ("account_id");
create index "flows_run_step_run_id_index" on "flows_run_step" ("run_id");
alter table "flows_run_step" add constraint "flows_run_step_kind_check" check ("kind" in ('wait', 'decide', 'send'));
alter table "flows_run_step" add constraint "flows_run_step_result_check" check ("result" in ('done', 'skipped', 'ended', 'held'));
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS}));
alter table "flows_run_step" add constraint "flows_run_step_run_id_position_unique" unique ("run_id", "position");`,
  // Going back drops the four tables: the flows, their steps, the runs and what each step did.
  down: `drop table if exists "flows_run_step" cascade;
drop table if exists "flows_run" cascade;
drop table if exists "flows_step" cascade;
drop table if exists "flows_flow" cascade;`,
});
