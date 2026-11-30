import { defineMigration } from '@buffcore/db';

// Written by hand as the generator would write it (C-115, as C-112's 0007 was): `ape migrate create`
// needs a database, which the coding turn does not have. It only adds columns, so a release can run
// it while the one before still reads the table. The update at its end is the one thing it does with
// the rows already there: people who came from Stripe or from her product's events are customers;
// everyone else has no kind, which reads as New. It needs a round-trip (migrate, migrate down,
// migrate) before it ships; the package's tests run it up and down.
export default defineMigration({
  name: '0008-kind',
  up: `alter table "contacts_contact" add column "kind" text null, add column "suggested_kind" text null, add column "suggested_why" text not null default '', add column "suggested_at" timestamptz null;
alter table "contacts_contact" add constraint "contacts_contact_kind_check" check ("kind" in ('customer', 'investor', 'partner', 'supplier', 'candidate', 'advisor', 'press', 'personal', 'other'));
alter table "contacts_contact" add constraint "contacts_contact_suggested_kind_check" check ("suggested_kind" in ('customer', 'investor', 'partner', 'supplier', 'candidate', 'advisor', 'press', 'personal', 'other'));
update "contacts_contact" set "kind" = 'customer' where "origin_source" in ('stripe', 'events');`,
  down: `alter table "contacts_contact" drop constraint "contacts_contact_kind_check";
alter table "contacts_contact" drop constraint "contacts_contact_suggested_kind_check";
alter table "contacts_contact" drop column "kind", drop column "suggested_kind", drop column "suggested_why", drop column "suggested_at";`,
});
