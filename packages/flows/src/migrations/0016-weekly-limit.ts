import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0016-weekly-limit',
  up: `create table "flows_weekly_limit" ("id" uuid not null, "account_id" uuid not null, "weekly_limit" int not null, "updated_at" timestamptz not null, primary key ("id"));
alter table "flows_weekly_limit" add constraint "flows_weekly_limit_account_id_unique" unique ("account_id");`,
  down: `drop table "flows_weekly_limit";`,
});
