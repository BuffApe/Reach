import { defineMigration } from '@buffcore/db';

const KINDS_BEFORE = `'wait', 'decide', 'send'`;
const KINDS = `${KINDS_BEFORE}, 'tag', 'update', 'alert'`;
const REASONS_BEFORE = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent', 'noAccess'`;
const REASONS = `${REASONS_BEFORE}, 'tagged', 'updated', 'alerted', 'alertNoted'`;

export default defineMigration({
  name: '0007-flow-steps',
  // Three more kinds of step (tag, update, alert) and what a run says about them.
  up: `alter table "flows_step" drop constraint "flows_step_kind_check";
alter table "flows_step" add constraint "flows_step_kind_check" check ("kind" in (${KINDS}));
alter table "flows_run_step" drop constraint "flows_run_step_kind_check";
alter table "flows_run_step" add constraint "flows_run_step_kind_check" check ("kind" in (${KINDS}));
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS}));`,
  // Going back drops the flows' new steps with what their runs kept of them, then the checks go back as they were.
  down: `delete from "flows_run_step" where "kind" in ('tag', 'update', 'alert');
delete from "flows_step" where "kind" in ('tag', 'update', 'alert');
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS_BEFORE}));
alter table "flows_run_step" drop constraint "flows_run_step_kind_check";
alter table "flows_run_step" add constraint "flows_run_step_kind_check" check ("kind" in (${KINDS_BEFORE}));
alter table "flows_step" drop constraint "flows_step_kind_check";
alter table "flows_step" add constraint "flows_step_kind_check" check ("kind" in (${KINDS_BEFORE}));`,
});
