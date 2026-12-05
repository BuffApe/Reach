import { defineMigration } from '@buffcore/db';

const REASONS_BEFORE = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent', 'noAccess', 'tagged', 'updated', 'alerted', 'alertNoted', 'variableEmpty', 'noTemplate', 'undone', 'gaveUp', 'suppressed'`;
const REASONS = `${REASONS_BEFORE}, 'stopReply', 'stopEvent'`;

/**
 * C-138, timing you can set:
 * - a flow keeps its stop rules once she changes them (a reply, her product's events); none until
 *   then, which is what it starts with, so every flow that is there keeps behaving as it did;
 * - a run's step can say a stop rule ended it: they replied, or did one of her product's events.
 *   Whether an awaited event came is the wait's own reason already (`waitedEvent`, `waitTimedOut`).
 * Going back drops the rules and keeps each such step as an end (`decideEnd`), which it was before.
 */
export default defineMigration({
  name: '0022-timing',
  up: `alter table "flows_flow" add column "stops" jsonb null;
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS}));`,
  down: `update "flows_run_step" set "reason" = 'decideEnd' where "reason" in ('stopReply', 'stopEvent');
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS_BEFORE}));
alter table "flows_flow" drop column "stops";`,
});
