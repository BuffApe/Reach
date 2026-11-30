import { defineMigration } from '@buffcore/db';

const REASONS_BEFORE = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent', 'noAccess', 'tagged', 'updated', 'alerted', 'alertNoted', 'variableEmpty', 'noTemplate', 'undone', 'gaveUp'`;
const REASONS = `${REASONS_BEFORE}, 'suppressed'`;

export default defineMigration({
  name: '0012-update-results',
  // How a sent update did (one row of counts for each update), the pause rule for each workspace, what became of
  // each person's email and whether they wrote back, and one thing more that a send can say (`suppressed`).
  up: `create table "flows_update_result" ("id" uuid not null, "account_id" uuid not null, "update_id" uuid not null, "sent" int not null default 0, "delivered" int not null default 0, "opened" int not null default 0, "clicked" int not null default 0, "bounced" int not null default 0, "complained" int not null default 0, "replied" int not null default 0, "updated_at" timestamptz not null, primary key ("id"));
create index "flows_update_result_account_id_index" on "flows_update_result" ("account_id");
create index "flows_update_result_update_id_index" on "flows_update_result" ("update_id");
alter table "flows_update_result" add constraint "flows_update_result_update_id_unique" unique ("update_id");
create table "flows_send_pause" ("id" uuid not null, "account_id" uuid not null, "bounced_n" int not null default 5, "bounced_per" int not null default 100, "complaints_n" int not null default 1, "complaints_per" int not null default 1000, "paused_at" timestamptz null, "paused_by" uuid null, "reason" jsonb null, "resumed_for" uuid null, "resumed_at" timestamptz null, primary key ("id"));
create index "flows_send_pause_account_id_index" on "flows_send_pause" ("account_id");
alter table "flows_send_pause" add constraint "flows_send_pause_account_id_unique" unique ("account_id");
alter table "flows_update_delivery" add column "outcome" text null;
alter table "flows_update_delivery" add column "replied" boolean not null default false;
alter table "flows_update_delivery" add constraint "flows_update_delivery_outcome_check" check ("outcome" in ('delivered', 'opened', 'clicked', 'bounced', 'complained'));
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS}));`,
  // Going back drops both tables and the two columns, and takes the new reason (and the steps that said it) off
  // what runs kept.
  down: `delete from "flows_run_step" where "reason" = 'suppressed';
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS_BEFORE}));
alter table "flows_update_delivery" drop constraint "flows_update_delivery_outcome_check";
alter table "flows_update_delivery" drop column "replied";
alter table "flows_update_delivery" drop column "outcome";
drop table if exists "flows_send_pause" cascade;
drop table if exists "flows_update_result" cascade;`,
});
