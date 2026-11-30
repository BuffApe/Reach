import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0001-init',
  up: `create table "reach_items" ("id" uuid not null, "account_id" uuid not null, "title" text not null, primary key ("id"));
create index "reach_items_account_id_index" on "reach_items" ("account_id");`,
  down: `drop table if exists "reach_items" cascade;`,
});
