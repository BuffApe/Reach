import { defineMigration } from '@buffcore/db';

const BEFORE = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent'`;

export default defineMigration({
  name: '0006-flow-triggers',
  // A flow's trigger was `start`; it is `manual` now, and an event or a time has its settings beside it.
  // A run an event started has no one signed in for it, so a step that must ask another package says
  // `noAccess` (a new reason) instead of failing.
  up: `update "flows_flow" set "trigger" = 'manual' where "trigger" = 'start';
alter table "flows_flow" alter column "trigger" set default 'manual';
alter table "flows_flow" add constraint "flows_flow_trigger_check" check ("trigger" in ('manual', 'event', 'time'));
alter table "flows_flow" add column "trigger_settings" jsonb not null default '{}';
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${BEFORE}, 'noAccess'));`,
  // Going back drops the settings (an event's name, a time), calls every trigger `start` again and says
  // `missing` for the steps that said `noAccess`.
  down: `update "flows_run_step" set "reason" = 'missing', "detail" = '{"needs":"another part of Reach"}' where "reason" = 'noAccess';
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${BEFORE}));
alter table "flows_flow" drop column "trigger_settings";
alter table "flows_flow" drop constraint "flows_flow_trigger_check";
update "flows_flow" set "trigger" = 'start';
alter table "flows_flow" alter column "trigger" set default 'start';`,
});
