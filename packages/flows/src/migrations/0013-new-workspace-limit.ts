import { defineMigration } from '@buffcore/db';

const WAS_REASONS = `'consentAgreed', 'consentTopicAgreed', 'consentTransactional', 'consentNotAgreed', 'consentUnknown', 'consentTopicNotAgreed', 'consentTopicUnknown', 'consentStopped', 'consentNobody', 'consentUnchecked', 'contentUnsubscribe', 'contentStop', 'contentTransactional', 'contentDisguised', 'contentNoUnsubscribe', 'contentNoStop', 'quietClear', 'quietOver', 'quietTransactional', 'consentTransactionalAfterStop', 'consentStoppedText', 'costWithin', 'costHeld', 'costFree', 'costNotMetered', 'costShort', 'costZero', 'costNoPrice', 'costUnchecked', 'costTaken', 'costSent', 'fatigueClear', 'fatigueAtLimit', 'spamClear', 'spamFound', 'postalSaved', 'postalMissing'`;
const WAS_CHECKS = `'consent', 'content', 'quiet-hours', 'cost', 'fatigue', 'spam', 'postal'`;

/** A new workspace's daily limit (C-096): the check and the one reason it gives when it holds an email. */
export default defineMigration({
  name: '0013-new-workspace-limit',
  up: `alter table "flows_gate_decision" drop constraint "flows_gate_decision_check_name_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_check_name_check" check ("check_name" in (${WAS_CHECKS}, 'daily'));
alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS_REASONS}, 'dailyAtLimit'));`,
  // Going back drops what the check wrote: those rows only say why an email waited, and asking the gate
  // again says it again.
  down: `delete from "flows_gate_decision" where "check_name" = 'daily' or "reason" = 'dailyAtLimit';
alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS_REASONS}));
alter table "flows_gate_decision" drop constraint "flows_gate_decision_check_name_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_check_name_check" check ("check_name" in (${WAS_CHECKS}));`,
});
