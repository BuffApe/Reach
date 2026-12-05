import { defineMigration } from '@buffcore/db';

/**
 * C-137, send one email from your product: each email her product asks for with its key, kept 30 days
 * with what came of it. Only adds a table.
 */
export default defineMigration({
  name: '0025-send-request',
  up: `create table "flows_send_request" ("id" uuid not null, "account_id" uuid not null, "source_id" uuid not null, "key_by" uuid null, "idempotency_key" text not null, "template_id" uuid not null, "version" int not null, "person_id" uuid not null, "data" jsonb not null, "status" text not null, "reason" text null, "detail" jsonb null, "message_id" uuid null, "next_at" timestamptz null, "created_at" timestamptz not null, "sent_at" timestamptz null, primary key ("id"));
create index "flows_send_request_account_id_index" on "flows_send_request" ("account_id");
create index "flows_send_request_template_id_index" on "flows_send_request" ("template_id");
create index "flows_send_request_person_id_index" on "flows_send_request" ("person_id");
create index "flows_send_request_next_at_index" on "flows_send_request" ("next_at");
create index "flows_send_request_created_at_index" on "flows_send_request" ("created_at");
create index "flows_send_request_idempotency_index" on "flows_send_request" ("account_id", "idempotency_key");
alter table "flows_send_request" add constraint "flows_send_request_status_check" check ("status" in ('queued', 'sent', 'held', 'skipped'));`,
  down: `drop table if exists "flows_send_request" cascade;`,
});
