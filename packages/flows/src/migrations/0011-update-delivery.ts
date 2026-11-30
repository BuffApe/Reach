import { defineMigration } from '@buffcore/db';

const REASONS_BEFORE = `'waitedTime', 'waitedEvent', 'waitTimedOut', 'decideGo', 'decideEnd', 'missing', 'noPerson', 'noAddress', 'noLine', 'gateSkipped', 'gateHeld', 'sent', 'noAccess', 'tagged', 'updated', 'alerted', 'alertNoted', 'variableEmpty', 'noTemplate'`;
const REASONS = `${REASONS_BEFORE}, 'undone', 'gaveUp'`;

export default defineMigration({
  name: '0011-update-delivery',
  // One row for each person and update (unique, so a send is never repeated), the reference an update's money is
  // held under, and the two things more that a send of an update can say.
  up: `alter table "flows_update" add column "hold_ref" text null;
create table "flows_update_delivery" ("id" uuid not null, "account_id" uuid not null, "update_id" uuid not null, "contact_id" uuid not null, "line_id" uuid not null, "channel" text not null, "scheduled_at" timestamptz not null, "status" text not null, "message_id" uuid null, "cost" int not null default 0, "attempts" int not null default 0, "first_failed_at" timestamptz null, "created_at" timestamptz not null, primary key ("id"));
create index "flows_update_delivery_account_id_index" on "flows_update_delivery" ("account_id");
create index "flows_update_delivery_update_id_index" on "flows_update_delivery" ("update_id");
alter table "flows_update_delivery" add constraint "flows_update_delivery_channel_check" check ("channel" in ('email', 'text'));
alter table "flows_update_delivery" add constraint "flows_update_delivery_status_check" check ("status" in ('scheduled', 'retrying', 'sent', 'skipped', 'failed', 'undone'));
alter table "flows_update_delivery" add constraint "flows_update_delivery_update_id_contact_id_unique" unique ("update_id", "contact_id");
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS}));`,
  // Going back drops the deliveries and the hold reference, takes the two new reasons (and the steps that said
  // them) off what runs kept, and puts an update that was past a draft back to one.
  down: `delete from "flows_run_step" where "reason" in ('undone', 'gaveUp');
alter table "flows_run_step" drop constraint "flows_run_step_reason_check";
alter table "flows_run_step" add constraint "flows_run_step_reason_check" check ("reason" in (${REASONS_BEFORE}));
drop table if exists "flows_update_delivery" cascade;
alter table "flows_update" drop column "hold_ref";
update "flows_update" set "status" = 'draft' where "status" <> 'draft';`,
});
