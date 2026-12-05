import { defineMigration } from '@buffcore/db';
import { FLOW_KEYS } from '../flow-keys.ts';

/**
 * C-135, your product's data in every email:
 * - a flow keeps its activation: who turned it on, when, and the action keys its steps may take with
 *   the product's own authority, and when it was last changed. A flow that is on now gets one, with no
 *   one named (nobody was kept), so the runs it has go on;
 * - a template's version keeps a fallback for each variable instead of one word: each variable its
 *   words use takes the word it had, and going back keeps the first. The one word's column stays,
 *   unread, until a later change drops it: a deploy's migrations only add, and the release before this
 *   one reads it. `fallbacks` keeps its default for that release's inserts, which do not name it;
 * - the work a request hands the worker (an event her product sent, a run to wake), which only the
 *   worker's own job starts flows from.
 */
export default defineMigration({
  name: '0021-product-data',
  up: `alter table "flows_flow" add column "activation_id" uuid null, add column "activated_by" uuid null, add column "activated_at" timestamptz null, add column "allowed_keys" jsonb null, add column "edited_at" timestamptz null;
update "flows_flow" set "activation_id" = gen_random_uuid(), "activated_at" = now(), "allowed_keys" = '${JSON.stringify(FLOW_KEYS)}'::jsonb where "state" = 'on';
alter table "flows_template_version" add column "fallbacks" jsonb not null default '{}'::jsonb;
update "flows_template_version" set "fallbacks" = (select coalesce(jsonb_object_agg("name", "fallback"), '{}'::jsonb) from jsonb_array_elements_text("variables") as "name") where "fallback" <> '';
create table "flows_pending" ("id" uuid not null, "account_id" uuid not null, "kind" text not null, "person_id" uuid null, "payload" jsonb not null, "created_at" timestamptz not null, primary key ("id"));
create index "flows_pending_account_id_index" on "flows_pending" ("account_id");
create index "flows_pending_person_id_index" on "flows_pending" ("person_id");
alter table "flows_pending" add constraint "flows_pending_kind_check" check ("kind" in ('event', 'wake'));`,
  down: `drop table if exists "flows_pending" cascade;
update "flows_template_version" set "fallback" = coalesce((select "value" from jsonb_each_text("fallbacks") order by "key" limit 1), '');
alter table "flows_template_version" drop column "fallbacks";
alter table "flows_flow" drop column "activation_id", drop column "activated_by", drop column "activated_at", drop column "allowed_keys", drop column "edited_at";`,
});
