import { defineMigration } from '@buffcore/db';

const WAS_REASONS = `'consentAgreed', 'consentTopicAgreed', 'consentTransactional', 'consentNotAgreed', 'consentUnknown', 'consentTopicNotAgreed', 'consentTopicUnknown', 'consentStopped', 'consentNobody', 'consentUnchecked', 'contentUnsubscribe', 'contentStop', 'contentTransactional', 'contentDisguised', 'contentNoUnsubscribe', 'contentNoStop', 'quietClear', 'quietOver', 'quietTransactional', 'consentTransactionalAfterStop', 'consentStoppedText'`;
const COST_REASONS = `'costWithin', 'costHeld', 'costFree', 'costNotMetered', 'costShort', 'costZero', 'costNoPrice', 'costUnchecked', 'costTaken'`;
const WAS_CHECKS = `'consent', 'content', 'quiet-hours'`;

export default defineMigration({
  name: '0003-cost-check',
  up: `alter table "flows_gate_decision" drop constraint "flows_gate_decision_check_name_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_check_name_check" check ("check_name" in (${WAS_CHECKS}, 'cost'));
alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS_REASONS}, ${COST_REASONS}));`,
  // Going back drops what the cost check wrote: its rows only say what a send cost, and the balance keeps the money.
  down: `delete from "flows_gate_decision" where "check_name" = 'cost';
alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS_REASONS}));
alter table "flows_gate_decision" drop constraint "flows_gate_decision_check_name_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_check_name_check" check ("check_name" in (${WAS_CHECKS}));`,
});
