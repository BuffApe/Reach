import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0001-init',
  up: `create table "contacts_contact" ("id" uuid not null, "account_id" uuid not null, "full_name" text not null default '', "origin_source" text not null, "origin_detail" text not null default '', "origin_at" timestamptz not null, "zone" text not null, "zone_from" text not null, "merged_into_id" uuid null, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_contact_account_id_index" on "contacts_contact" ("account_id");
create index "contacts_contact_merged_into_id_index" on "contacts_contact" ("merged_into_id");
create table "contacts_address" ("id" uuid not null, "account_id" uuid not null, "contact_id" uuid not null, "channel" text not null, "address_text" text not null, "normal_address" text not null, "is_primary" boolean not null default false, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_address_account_id_index" on "contacts_address" ("account_id");
create index "contacts_address_contact_id_index" on "contacts_address" ("contact_id");
create index "contacts_address_normal_address_index" on "contacts_address" ("normal_address");
alter table "contacts_address" add constraint "contacts_address_contact_id_channel_normal_address_unique" unique ("contact_id", "channel", "normal_address");
create table "contacts_tag" ("id" uuid not null, "account_id" uuid not null, "contact_id" uuid not null, "tag" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_tag_account_id_index" on "contacts_tag" ("account_id");
create index "contacts_tag_contact_id_index" on "contacts_tag" ("contact_id");
create index "contacts_tag_tag_index" on "contacts_tag" ("tag");
alter table "contacts_tag" add constraint "contacts_tag_contact_id_tag_unique" unique ("contact_id", "tag");
create table "contacts_merge" ("id" uuid not null, "account_id" uuid not null, "kept_id" uuid not null, "merged_id" uuid not null, "merged_at" timestamptz not null, "undo_until" timestamptz not null, "undone_at" timestamptz null, "moved" jsonb not null, primary key ("id"));
create index "contacts_merge_account_id_index" on "contacts_merge" ("account_id");
create index "contacts_merge_kept_id_index" on "contacts_merge" ("kept_id");
create index "contacts_merge_merged_id_index" on "contacts_merge" ("merged_id");
alter table "contacts_contact" add constraint "contacts_contact_origin_source_check" check ("origin_source" in ('spreadsheet', 'stripe', 'events', 'signup'));
alter table "contacts_contact" add constraint "contacts_contact_zone_from_check" check ("zone_from" in ('file', 'area-code', 'business'));
alter table "contacts_address" add constraint "contacts_address_channel_check" check ("channel" in ('email', 'phone'));`,
  down: `drop table if exists "contacts_contact" cascade;
drop table if exists "contacts_address" cascade;
drop table if exists "contacts_tag" cascade;
drop table if exists "contacts_merge" cascade;`,
});
