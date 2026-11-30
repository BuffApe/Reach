import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0007-refund',
  up: `create table "reach_refund" ("id" uuid not null, "account_id" uuid not null, "topup" text not null, "press_key" text not null, "cents" int not null, "taken_cents" int not null default 0, "source" text not null, "state" text not null default 'waiting', "by_name" text null, "reason" text not null default '', "confirmed" boolean not null default false, "created_at" timestamptz not null, "settled_at" timestamptz null, "failed_at" timestamptz null, primary key ("id"));
create index "reach_refund_account_id_index" on "reach_refund" ("account_id");
create index "reach_refund_topup_index" on "reach_refund" ("topup");
alter table "reach_refund" add constraint "reach_refund_account_id_topup_press_key_unique" unique ("account_id", "topup", "press_key");
alter table "reach_refund" add constraint "reach_refund_source_check" check ("source" in ('reach', 'stripe', 'dispute'));
alter table "reach_refund" add constraint "reach_refund_state_check" check ("state" in ('waiting', 'went', 'failed'));
alter table "reach_balance_entry" drop constraint "reach_balance_entry_kind_check";
alter table "reach_balance_entry" add constraint "reach_balance_entry_kind_check" check ("kind" in ('credit', 'draw', 'reversal', 'hold', 'release', 'free', 'refund'));
alter table "reach_balance_entry" drop constraint "reach_balance_entry_what_check";
alter table "reach_balance_entry" add constraint "reach_balance_entry_what_check" check ("what" in ('starter', 'site', 'firstEmail', 'ownSend', 'update', 'topup', 'ai', 'refund'));`,
  down: `drop table if exists "reach_refund" cascade;
delete from "reach_balance_entry" where "kind" = 'refund' or "what" = 'refund';
alter table "reach_balance_entry" drop constraint "reach_balance_entry_kind_check";
alter table "reach_balance_entry" add constraint "reach_balance_entry_kind_check" check ("kind" in ('credit', 'draw', 'reversal', 'hold', 'release', 'free'));
alter table "reach_balance_entry" drop constraint "reach_balance_entry_what_check";
alter table "reach_balance_entry" add constraint "reach_balance_entry_what_check" check ("what" in ('starter', 'site', 'firstEmail', 'ownSend', 'update', 'topup', 'ai'));`,
});
