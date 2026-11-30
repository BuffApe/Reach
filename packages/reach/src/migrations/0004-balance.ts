import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0004-balance',
  up: `create table "reach_balance_entry" ("id" uuid not null, "account_id" uuid not null, "kind" text not null, "what" text not null, "amount_cents" int not null, "reference" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "reach_balance_entry_account_id_index" on "reach_balance_entry" ("account_id");
alter table "reach_balance_entry" add constraint "reach_balance_entry_account_id_kind_reference_unique" unique ("account_id", "kind", "reference");
alter table "reach_balance_entry" add constraint "reach_balance_entry_kind_check" check ("kind" in ('credit', 'draw', 'reversal', 'hold', 'release', 'free'));
alter table "reach_balance_entry" add constraint "reach_balance_entry_what_check" check ("what" in ('starter', 'site', 'firstEmail', 'ownSend', 'update', 'topup'));`,
  down: `drop table if exists "reach_balance_entry" cascade;`,
});
