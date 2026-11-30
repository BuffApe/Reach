import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0004-events',
  up: `create table "contacts_event_source" ("id" uuid not null, "account_id" uuid not null, "name" text not null, "key_hash" text not null, "key_hint" text not null, "status" text not null, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_event_source_account_id_index" on "contacts_event_source" ("account_id");
alter table "contacts_event_source" add constraint "contacts_event_source_key_hash_unique" unique ("key_hash");
alter table "contacts_event_source" add constraint "contacts_event_source_status_check" check ("status" in ('active', 'revoked'));
create table "contacts_event" ("id" uuid not null, "account_id" uuid not null, "source_id" uuid not null, "name" text not null, "contact_id" uuid null, "said" jsonb null, "props" jsonb not null, "test" boolean not null default false, "at" timestamptz not null, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_event_account_id_index" on "contacts_event" ("account_id");
create index "contacts_event_source_id_index" on "contacts_event" ("source_id");
create index "contacts_event_contact_id_index" on "contacts_event" ("contact_id");
alter table "contacts_consent" drop constraint "contacts_consent_source_check";
alter table "contacts_consent" add constraint "contacts_consent_source_check" check ("source" in ('import', 'signup', 'reply', 'event', 'owner'));`,
  // Going back keeps every answer: one that an event brought reads as a sign-up again.
  down: `update "contacts_consent" set "source" = 'signup' where "source" = 'event';
alter table "contacts_consent" drop constraint "contacts_consent_source_check";
alter table "contacts_consent" add constraint "contacts_consent_source_check" check ("source" in ('import', 'signup', 'reply', 'owner'));
drop table if exists "contacts_event" cascade;
drop table if exists "contacts_event_source" cascade;`,
});
