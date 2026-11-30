import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0001-init',
  up: `create table "channels_line" ("id" uuid not null, "account_id" uuid not null, "kind" text not null, "address" text not null, "capabilities" text not null, "purpose" text not null, "owner_id" uuid null, "hours" jsonb null, "private_codes" boolean not null default false, "status" text not null default 'active', "created_at" timestamptz not null, primary key ("id"));
create index "channels_line_account_id_index" on "channels_line" ("account_id");
alter table "channels_line" add constraint "channels_line_kind_address_unique" unique ("kind", "address");
create table "channels_message" ("id" uuid not null, "account_id" uuid not null, "line_id" uuid not null, "channel" text not null, "direction" text not null, "person_id" uuid null, "peer" text not null, "subject" text not null default '', "body" text not null, "status" text not null, "provider_id" text null, "cost_cents" real not null default 0, "created_at" timestamptz not null, primary key ("id"));
create index "channels_message_account_id_index" on "channels_message" ("account_id");
create index "channels_message_line_id_index" on "channels_message" ("line_id");
create index "channels_message_person_id_index" on "channels_message" ("person_id");
create index "channels_message_provider_id_index" on "channels_message" ("provider_id");
alter table "channels_line" add constraint "channels_line_kind_check" check ("kind" in ('email', 'phone', 'push', 'in_app'));
alter table "channels_line" add constraint "channels_line_capabilities_check" check ("capabilities" in ('voice', 'texts', 'both', 'receive_only'));
alter table "channels_line" add constraint "channels_line_purpose_check" check ("purpose" in ('sales', 'support', 'social_sign_ups', 'founder'));
alter table "channels_line" add constraint "channels_line_status_check" check ("status" in ('active', 'paused'));
alter table "channels_message" add constraint "channels_message_channel_check" check ("channel" in ('email', 'phone', 'push', 'in_app'));
alter table "channels_message" add constraint "channels_message_direction_check" check ("direction" in ('out', 'in'));
alter table "channels_message" add constraint "channels_message_status_check" check ("status" in ('queued', 'sent', 'delivered', 'bounced', 'complained', 'received'));`,
  down: `drop table if exists "channels_line" cascade;
drop table if exists "channels_message" cascade;`,
});
