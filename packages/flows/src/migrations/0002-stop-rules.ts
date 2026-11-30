import { defineMigration } from '@buffcore/db';

const WAS = `'consentAgreed', 'consentTopicAgreed', 'consentTransactional', 'consentNotAgreed', 'consentUnknown', 'consentTopicNotAgreed', 'consentTopicUnknown', 'consentStopped', 'consentNobody', 'consentUnchecked', 'contentUnsubscribe', 'contentStop', 'contentTransactional', 'contentDisguised', 'contentNoUnsubscribe', 'contentNoStop', 'quietClear', 'quietOver', 'quietTransactional'`;
const ADDED = `'consentTransactionalAfterStop', 'consentStoppedText'`;

export default defineMigration({
  name: '0002-stop-rules',
  up: `alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS}, ${ADDED}));`,
  // Going back keeps every decision: the two new reasons were both a stop, which is what they read as before.
  down: `update "flows_gate_decision" set "reason" = 'consentStopped' where "reason" in (${ADDED});
alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS}));`,
});
