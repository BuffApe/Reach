import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0010-updates',
  // An update (what she wants to tell people, and its draft) and who it goes to (a filter and a topic, with the
  // counts at the time). A broadcast is a flow, so a flow may now come from an update.
  up: `alter table "flows_flow" drop constraint "flows_flow_source_check";
alter table "flows_flow" add constraint "flows_flow_source_check" check ("source" in ('owner', 'template', 'playbook', 'update'));
create table "flows_update" ("id" uuid not null, "account_id" uuid not null, "intent" text not null, "note" text not null default '', "subject" text not null, "body" text not null, "line_id" uuid null, "channel" text not null, "topic" text not null, "when_kind" text not null, "template_id" uuid null, "flow_id" uuid null, "status" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "flows_update_account_id_index" on "flows_update" ("account_id");
create index "flows_update_flow_id_index" on "flows_update" ("flow_id");
alter table "flows_update" add constraint "flows_update_channel_check" check ("channel" in ('email', 'text'));
alter table "flows_update" add constraint "flows_update_when_kind_check" check ("when_kind" in ('later', 'now'));
alter table "flows_update" add constraint "flows_update_status_check" check ("status" in ('draft', 'scheduled', 'undone', 'sending', 'retrying', 'held', 'sent'));
create table "flows_update_audience" ("id" uuid not null, "account_id" uuid not null, "update_id" uuid not null, "filter" jsonb not null, "topic" text not null, "total" int not null, "agreed" int not null, "zones" jsonb not null, "zone_names" jsonb not null, "counted_at" timestamptz not null, primary key ("id"));
create index "flows_update_audience_account_id_index" on "flows_update_audience" ("account_id");
create index "flows_update_audience_update_id_index" on "flows_update_audience" ("update_id");
alter table "flows_update_audience" add constraint "flows_update_audience_update_id_unique" unique ("update_id");`,
  // Going back drops both tables and the flows the updates made: a flow that came from an update has no meaning without it.
  down: `drop table if exists "flows_update_audience" cascade;
drop table if exists "flows_update" cascade;
delete from "flows_step" where "flow_id" in (select "id" from "flows_flow" where "source" = 'update');
delete from "flows_run_step" where "run_id" in (select "id" from "flows_run" where "flow_id" in (select "id" from "flows_flow" where "source" = 'update'));
delete from "flows_run" where "flow_id" in (select "id" from "flows_flow" where "source" = 'update');
delete from "flows_flow" where "source" = 'update';
alter table "flows_flow" drop constraint "flows_flow_source_check";
alter table "flows_flow" add constraint "flows_flow_source_check" check ("source" in ('owner', 'template', 'playbook'));`,
});
