import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0018-waitlist',
  up: `create table "flows_waitlist" (
  "id" uuid primary key, "account_id" uuid not null, "slug" text not null,
  "open" boolean not null, "opened" boolean not null, "business" text not null, "product" text not null, "pitch" text not null,
  "reward" text not null, "move_by_friends" boolean not null, "cap_at250" boolean not null, "milestones" jsonb not null,
  "revision" integer not null,
  constraint "flows_waitlist_account_id_unique" unique ("account_id"),
  constraint "flows_waitlist_slug_unique" unique ("slug")
);
create table "flows_waitlist_entry" (
  "id" uuid primary key, "account_id" uuid not null, "email" text not null, "locale" text not null,
  "joined_at" timestamptz not null, "reward" text not null, "device" text null,
  "reason" text null,
  "referrer_id" uuid null, "referral" uuid not null, "receipt" uuid not null,
  "confirmation" uuid not null, "confirmed_at" timestamptz null, "position" integer null,
  "friends" integer not null, "places_moved" integer not null, "mail_version" integer not null, "mail_pending" boolean not null,
  "mailed_at" timestamptz null, "invite_batch" uuid null, "invite_token" uuid null,
  "invited_at" timestamptz null, "contact_id" uuid null,
  constraint "flows_waitlist_entry_account_email_unique" unique ("account_id", "email"),
  constraint "flows_waitlist_entry_referral_unique" unique ("referral"),
  constraint "flows_waitlist_entry_receipt_unique" unique ("receipt"),
  constraint "flows_waitlist_entry_confirmation_unique" unique ("confirmation"),
  constraint "flows_waitlist_entry_invite_token_unique" unique ("invite_token"),
  constraint "flows_waitlist_entry_reason_check" check ("reason" in ('throwaway', 'device', 'burst'))
);
create index "flows_waitlist_entry_account_id_index" on "flows_waitlist_entry" ("account_id");
create index "flows_waitlist_entry_line_index" on "flows_waitlist_entry" ("account_id", "position");
create index "flows_waitlist_entry_joined_index" on "flows_waitlist_entry" ("account_id", "joined_at");
create index "flows_waitlist_entry_invite_batch_index" on "flows_waitlist_entry" ("invite_batch");`,
  down: `drop table "flows_waitlist_entry";
drop table "flows_waitlist";`,
});
