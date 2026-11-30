import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0002-consent',
  up: `create table "contacts_consent" ("id" uuid not null, "account_id" uuid not null, "contact_id" uuid not null, "channel" text not null, "state" text not null, "source" text not null, "evidence" text not null default '', "at" timestamptz not null, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_consent_account_id_index" on "contacts_consent" ("account_id");
create index "contacts_consent_contact_id_index" on "contacts_consent" ("contact_id");
alter table "contacts_consent" add constraint "contacts_consent_channel_check" check ("channel" in ('email', 'text'));
alter table "contacts_consent" add constraint "contacts_consent_state_check" check ("state" in ('agreed', 'not-agreed', 'stopped'));
alter table "contacts_consent" add constraint "contacts_consent_source_check" check ("source" in ('import', 'signup', 'reply', 'owner'));`,
  down: `drop table if exists "contacts_consent" cascade;`,
});
