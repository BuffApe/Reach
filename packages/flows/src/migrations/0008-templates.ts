import { defineMigration } from '@buffcore/db';

const REASONS_BEFORE = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent', 'noAccess', 'tagged', 'updated', 'alerted', 'alertNoted'`;
const REASONS = `${REASONS_BEFORE}, 'variableEmpty', 'noTemplate'`;

export default defineMigration({
  name: '0008-templates',
  // Templates and their versions, what a send says it went out from, and two more things a run can say.
  up: `create table "flows_template" ("id" uuid not null, "account_id" uuid not null, "purpose" text not null, "channel" text not null, "name" text not null, "line_id" uuid null, "current_version" int not null, "created_at" timestamptz not null, primary key ("id"));
create index "flows_template_account_id_index" on "flows_template" ("account_id");
alter table "flows_template" add constraint "flows_template_purpose_check" check ("purpose" in ('sales', 'newsletter', 'transactional', 'support', 'updates'));
alter table "flows_template" add constraint "flows_template_channel_check" check ("channel" in ('email', 'text'));
create table "flows_template_version" ("id" uuid not null, "account_id" uuid not null, "template_id" uuid not null, "number" int not null, "subject" text not null, "body" text not null, "variables" jsonb not null, "fallback" text not null default '', "at" timestamptz not null, primary key ("id"));
create index "flows_template_version_account_id_index" on "flows_template_version" ("account_id");
create index "flows_template_version_template_id_index" on "flows_template_version" ("template_id");
alter table "flows_template_version" add constraint "flows_template_version_template_id_number_unique" unique ("template_id", "number");
alter table "flows_run_step" add column "template_id" uuid null, add column "template_version" int null;
create index "flows_run_step_template_id_index" on "flows_run_step" ("template_id");
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS}));`,
  // Going back drops the templates and their versions, forgets which template a send came from, and takes
  // the two new reasons (and the steps that said them) off what runs kept.
  down: `delete from "flows_run_step" where "reason" in ('variableEmpty', 'noTemplate');
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS_BEFORE}));
drop index if exists "flows_run_step_template_id_index";
alter table "flows_run_step" drop column "template_version", drop column "template_id";
drop table if exists "flows_template_version" cascade;
drop table if exists "flows_template" cascade;`,
});
