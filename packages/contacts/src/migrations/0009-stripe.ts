import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0009-stripe',
  up: `create table "contacts_stripe_connection" ("id" uuid not null, "account_id" uuid not null, "stripe_account_id" text not null, "name" text not null default '', "stripe_token" text not null, "connected_at" timestamptz not null, "read_at" timestamptz null, primary key ("id"));
alter table "contacts_stripe_connection" add constraint "contacts_stripe_connection_account_id_unique" unique ("account_id");`,
  // Going back removes the connections: a token is never kept apart from its table, and each person
  // connects again. People already brought in stay.
  down: `drop table if exists "contacts_stripe_connection" cascade;`,
});
