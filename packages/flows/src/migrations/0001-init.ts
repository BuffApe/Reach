import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0001-init',
  up: `create table "flows_gate_decision" ("id" uuid not null, "account_id" uuid not null, "message_ref" text not null, "contact_id" uuid not null, "check_name" text not null, "result" text not null, "reason" text not null, "detail" jsonb not null, "at" timestamptz not null, primary key ("id"));
create index "flows_gate_decision_account_id_index" on "flows_gate_decision" ("account_id");
create index "flows_gate_decision_message_ref_index" on "flows_gate_decision" ("message_ref");
create index "flows_gate_decision_contact_id_index" on "flows_gate_decision" ("contact_id");
alter table "flows_gate_decision" add constraint "flows_gate_decision_check_name_check" check ("check_name" in ('consent', 'content', 'quiet-hours'));
alter table "flows_gate_decision" add constraint "flows_gate_decision_result_check" check ("result" in ('send', 'skip', 'hold'));
alter table "flows_gate_decision" add constraint "flows_gate_decision_reason_check" check ("reason" in ('consentAgreed', 'consentTopicAgreed', 'consentTransactional', 'consentNotAgreed', 'consentUnknown', 'consentTopicNotAgreed', 'consentTopicUnknown', 'consentStopped', 'consentNobody', 'consentUnchecked', 'contentUnsubscribe', 'contentStop', 'contentTransactional', 'contentDisguised', 'contentNoUnsubscribe', 'contentNoStop', 'quietClear', 'quietOver', 'quietTransactional'));`,
  down: `drop table if exists "flows_gate_decision" cascade;`,
});
