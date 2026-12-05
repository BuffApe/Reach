import { defineMigration } from '@buffcore/db';

const REASONS_BEFORE = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent', 'noAccess', 'tagged', 'updated', 'alerted', 'alertNoted', 'variableEmpty', 'noTemplate', 'undone', 'gaveUp', 'suppressed', 'stopReply', 'stopEvent'`;
const REASONS = `${REASONS_BEFORE}, 'refused'`;

/**
 * A run's step can say `channels` refused its send for good (C-137's first task): someone's own
 * address in a run her product started. Going back keeps each such step as one that could not ask
 * (`noAccess`), which is what the release before said of a refusal it could catch.
 */
export default defineMigration({
  name: '0024-refused-step',
  up: `alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS}));`,
  down: `update "flows_run_step" set "reason" = 'noAccess' where "reason" = 'refused';
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS_BEFORE}));`,
});
