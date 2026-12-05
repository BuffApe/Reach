import { defineMigration } from '@buffcore/db';

/**
 * C-136: events from Stripe and her waitlist start flows. An event says where it came from, and what
 * makes it one (a payment's invoice or PaymentIntent), kept once for each source. The connection
 * keeps the last event read, when, and the last payment; a person may come from her waitlist. Only
 * adds: every new column has a default or may be empty, and the origin check only grows.
 */
export default defineMigration({
  name: '0012-start-events',
  up: `alter table "contacts_event" add column "origin" text not null default 'product';
alter table "contacts_event" add column "ref" text null;
alter table "contacts_event" add constraint "contacts_event_origin_check" check ("origin" in ('product', 'stripe', 'waitlist'));
create unique index "contacts_event_source_id_ref_unique" on "contacts_event" ("account_id", "source_id", "ref") where "ref" is not null;
alter table "contacts_stripe_connection" add column "last_event_id" text null;
alter table "contacts_stripe_connection" add column "last_event_at" timestamptz null;
alter table "contacts_stripe_connection" add column "events_read_at" timestamptz null;
alter table "contacts_stripe_connection" add column "last_payment" jsonb null;
alter table "contacts_stripe_connection" add column "payments_refused" boolean not null default false;
alter table "contacts_contact" drop constraint "contacts_contact_origin_source_check";
alter table "contacts_contact" add constraint "contacts_contact_origin_source_check" check ("origin_source" in ('spreadsheet', 'stripe', 'events', 'signup', 'waitlist'));`,
  // Going back keeps every person: one from the waitlist reads as signed up on it, as before C-136.
  // Events from Stripe and the waitlist go, since nothing before C-136 can tell them from her product's.
  down: `update "contacts_contact" set "origin_source" = 'signup' where "origin_source" = 'waitlist';
alter table "contacts_contact" drop constraint "contacts_contact_origin_source_check";
alter table "contacts_contact" add constraint "contacts_contact_origin_source_check" check ("origin_source" in ('spreadsheet', 'stripe', 'events', 'signup'));
delete from "contacts_event" where "origin" <> 'product';
drop index if exists "contacts_event_source_id_ref_unique";
alter table "contacts_event" drop constraint if exists "contacts_event_origin_check";
alter table "contacts_event" drop column if exists "ref";
alter table "contacts_event" drop column if exists "origin";
alter table "contacts_stripe_connection" drop column if exists "payments_refused";
alter table "contacts_stripe_connection" drop column if exists "last_payment";
alter table "contacts_stripe_connection" drop column if exists "events_read_at";
alter table "contacts_stripe_connection" drop column if exists "last_event_at";
alter table "contacts_stripe_connection" drop column if exists "last_event_id";`,
});
