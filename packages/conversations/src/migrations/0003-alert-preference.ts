import { defineMigration } from '@buffcore/db';

// Written by hand (C-024): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for `AlertPreferenceEntity`, and the package's tests round-trip it.
export default defineMigration({
  name: '0003-alert-preference',
  up: `create table "conversations_alert_preference" ("id" uuid not null, "account_id" uuid not null, "member_id" uuid not null, "kind" text not null, "on" boolean not null, primary key ("id"));
create index "conversations_alert_preference_account_id_index" on "conversations_alert_preference" ("account_id");
alter table "conversations_alert_preference" add constraint "conversations_alert_preference_member_kind_unique" unique ("account_id", "member_id", "kind");
alter table "conversations_alert_preference" add constraint "conversations_alert_preference_kind_check" check ("kind" in ('mine', 'mention', 'reminder', 'handed', 'paused', 'milestone', 'all'));`,
  down: `drop table if exists "conversations_alert_preference" cascade;`,
});
