import { defineMigration } from '@buffcore/db';

/**
 * This extension was the key `payments` (C-012) until BuffCore's own `@buffcore/payments` needed it.
 * A database that has the old table keeps its rows: the table, its index and its constraints are
 * renamed, and the old key's record of its first migration goes, so BuffCore's `payments` (its own
 * `0001-init`) is not mistaken for already run. Any other database gets the table made new. Each
 * statement sits on one line, because the runner splits where a line ends in `;`.
 */
const ADOPT_THE_OLD_TABLE = `do $$ begin if to_regclass('payments_checkout') is not null and to_regclass('topup_checkout') is null then alter table "payments_checkout" rename to "topup_checkout"; alter table "topup_checkout" rename constraint "payments_checkout_pkey" to "topup_checkout_pkey"; alter index "payments_checkout_account_id_index" rename to "topup_checkout_account_id_index"; alter table "topup_checkout" rename constraint "payments_checkout_provider_check" to "topup_checkout_provider_check"; alter table "topup_checkout" rename constraint "payments_checkout_status_check" to "topup_checkout_status_check"; delete from app_migrations where module = 'payments' and name = '0001-init'; end if; end $$`;

export default defineMigration({
  name: '0001-init',
  up: `${ADOPT_THE_OLD_TABLE};
create table if not exists "topup_checkout" ("id" uuid not null, "account_id" uuid not null, "amount_cents" int not null, "reference" text not null, "provider" text not null, "provider_id" text null, "status" text not null default 'open', "created_at" timestamptz not null, "settled_at" timestamptz null, primary key ("id"), constraint "topup_checkout_provider_check" check ("provider" in ('simulator', 'stripe')), constraint "topup_checkout_status_check" check ("status" in ('open', 'paid', 'failed')));
create index if not exists "topup_checkout_account_id_index" on "topup_checkout" ("account_id");`,
  down: `drop table if exists "topup_checkout" cascade;`,
});
