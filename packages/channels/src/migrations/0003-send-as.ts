import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0003-send-as',
  up: `create table "channels_send_as" ("id" uuid not null, "account_id" uuid not null, "line_id" uuid not null, "member_id" uuid not null, "granted_by" uuid not null, "starts_at" timestamptz not null, "ends_at" timestamptz null, "ended_at" timestamptz null, "ended_how" text null, primary key ("id"));
create index "channels_send_as_account_id_index" on "channels_send_as" ("account_id");
create index "channels_send_as_line_id_index" on "channels_send_as" ("line_id");
create index "channels_send_as_member_id_index" on "channels_send_as" ("member_id");
alter table "channels_send_as" add constraint "channels_send_as_ended_how_check" check ("ended_how" in ('taken', 'time', 'removed'));
alter table "channels_line" add column "personal" boolean not null default false;
alter table "channels_line" add column "sign_as" text not null default 'person';
alter table "channels_line" add constraint "channels_line_sign_as_check" check ("sign_as" in ('person', 'address'));
update "channels_line" set "personal" = true where "purpose" = 'founder';
alter table "channels_message" add column "sent_by" uuid null;`,
  down: `alter table "channels_message" drop column "sent_by";
alter table "channels_line" drop constraint "channels_line_sign_as_check";
alter table "channels_line" drop column "sign_as";
alter table "channels_line" drop column "personal";
drop table if exists "channels_send_as" cascade;`,
});
