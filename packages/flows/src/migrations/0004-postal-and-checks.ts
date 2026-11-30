import { defineMigration } from '@buffcore/db';

const WAS_REASONS = `'consentAgreed', 'consentTopicAgreed', 'consentTransactional', 'consentNotAgreed', 'consentUnknown', 'consentTopicNotAgreed', 'consentTopicUnknown', 'consentStopped', 'consentNobody', 'consentUnchecked', 'contentUnsubscribe', 'contentStop', 'contentTransactional', 'contentDisguised', 'contentNoUnsubscribe', 'contentNoStop', 'quietClear', 'quietOver', 'quietTransactional', 'consentTransactionalAfterStop', 'consentStoppedText', 'costWithin', 'costHeld', 'costFree', 'costNotMetered', 'costShort', 'costZero', 'costNoPrice', 'costUnchecked', 'costTaken'`;
const NEW_REASONS = `'costSent', 'fatigueClear', 'fatigueAtLimit', 'spamClear', 'spamFound', 'postalSaved', 'postalMissing'`;
const WAS_CHECKS = `'consent', 'content', 'quiet-hours', 'cost'`;
const NEW_CHECKS = `'fatigue', 'spam', 'postal'`;

export default defineMigration({
  name: '0004-postal-and-checks',
  up: `create table "flows_postal_address" ("id" uuid not null, "account_id" uuid not null, "address" text not null, "updated_at" timestamptz not null, primary key ("id"));
alter table "flows_postal_address" add constraint "flows_postal_address_account_id_unique" unique ("account_id");
alter table "flows_gate_decision" drop constraint "flows_gate_decision_check_name_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_check_name_check" check ("check_name" in (${WAS_CHECKS}, ${NEW_CHECKS}));
alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS_REASONS}, ${NEW_REASONS}));`,
  // Going back drops the address (the owner is asked again) and what the new checks wrote: those rows only
  // say why a send was held or skipped, and asking the gate again says it again. The rows that say what
  // went out are dropped too, so fatigue forgets what was sent (the running total is the cost rows' and stays).
  down: `drop table if exists "flows_postal_address" cascade;
delete from "flows_gate_decision" where "check_name" in (${NEW_CHECKS}) or "reason" = 'costSent';
alter table "flows_gate_decision" drop constraint "flows_gate_decision_reason_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in (${WAS_REASONS}));
alter table "flows_gate_decision" drop constraint "flows_gate_decision_check_name_check";
alter table "flows_gate_decision" add constraint "flows_gate_decision_check_name_check" check ("check_name" in (${WAS_CHECKS}));`,
});
