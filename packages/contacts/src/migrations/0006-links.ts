import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0006-links',
  up: `create table "contacts_preference_token" ("id" uuid not null, "account_id" uuid not null, "contact_id" uuid not null, "token_hash" text not null, "message" text not null default '', "business" text not null default '', "confirms" jsonb not null, "expires_at" timestamptz not null, "used_at" timestamptz null, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_preference_token_account_id_index" on "contacts_preference_token" ("account_id");
create index "contacts_preference_token_contact_id_index" on "contacts_preference_token" ("contact_id");
alter table "contacts_preference_token" add constraint "contacts_preference_token_token_hash_unique" unique ("token_hash");
alter table "contacts_consent" drop constraint "contacts_consent_source_check";
alter table "contacts_consent" add constraint "contacts_consent_source_check" check ("source" in ('import', 'signup', 'reply', 'event', 'owner', 'page'));`,
  // Going back keeps every answer: one a person's page wrote reads as their own reply again.
  down: `update "contacts_consent" set "source" = 'reply' where "source" = 'page';
alter table "contacts_consent" drop constraint "contacts_consent_source_check";
alter table "contacts_consent" add constraint "contacts_consent_source_check" check ("source" in ('import', 'signup', 'reply', 'event', 'owner'));
drop table if exists "contacts_preference_token" cascade;`,
});
