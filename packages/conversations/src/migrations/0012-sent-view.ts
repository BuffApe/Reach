import { defineMigration } from '@buffcore/db';

// Written by hand (C-144): `ape migrate create` needs a database, which the coding turn does not have.
// It only adds: one table, a row for each member who made a way of opening Sent her default. A member
// with no row opens Sent on everything, as before. The package's tests round-trip it.
export default defineMigration({
  name: '0012-sent-view',
  up: `create table "conversations_sent_view" ("id" uuid not null, "account_id" uuid not null, "member_id" uuid not null, "opens_on" text not null, primary key ("id"));
create index "conversations_sent_view_account_id_index" on "conversations_sent_view" ("account_id");
alter table "conversations_sent_view" add constraint "conversations_sent_view_member_unique" unique ("account_id", "member_id");
alter table "conversations_sent_view" add constraint "conversations_sent_view_opens_on_check" check ("opens_on" in ('team', 'product'));`,
  down: `drop table if exists "conversations_sent_view" cascade;`,
});
