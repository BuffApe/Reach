import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0002-sending-domain',
  up: `create table "channels_domain" ("id" uuid not null, "account_id" uuid not null, "name" text not null, "status" text not null default 'pending', "checked_at" timestamptz null, "created_at" timestamptz not null, primary key ("id"));
create index "channels_domain_account_id_index" on "channels_domain" ("account_id");
alter table "channels_domain" add constraint "channels_domain_name_unique" unique ("name");
create table "channels_domain_record" ("id" uuid not null, "account_id" uuid not null, "domain_id" uuid not null, "key" text not null, "type" text not null, "name" text not null, "value" text not null, "state" text not null default 'pending', primary key ("id"));
create index "channels_domain_record_account_id_index" on "channels_domain_record" ("account_id");
create index "channels_domain_record_domain_id_index" on "channels_domain_record" ("domain_id");
alter table "channels_domain" add constraint "channels_domain_status_check" check ("status" in ('pending', 'ready', 'wrong'));
alter table "channels_domain_record" add constraint "channels_domain_record_key_check" check ("key" in ('verify', 'sign', 'replies'));
alter table "channels_domain_record" add constraint "channels_domain_record_type_check" check ("type" in ('TXT', 'CNAME'));
alter table "channels_domain_record" add constraint "channels_domain_record_state_check" check ("state" in ('pending', 'ready', 'wrong'));`,
  down: `drop table if exists "channels_domain" cascade;
drop table if exists "channels_domain_record" cascade;`,
});
