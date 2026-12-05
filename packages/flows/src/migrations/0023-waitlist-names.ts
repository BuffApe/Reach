import { defineMigration } from '@buffcore/db';

/**
 * C-136: an entry keeps the first name they gave (empty when they gave none) and the person their
 * confirmation made. Only adds: the running release reads neither.
 */
export default defineMigration({
  name: '0023-waitlist-names',
  up: `alter table "flows_waitlist_entry" add column "first_name" text not null default '';
alter table "flows_waitlist_entry" add column "person_id" uuid null;`,
  down: `alter table "flows_waitlist_entry" drop column if exists "person_id";
alter table "flows_waitlist_entry" drop column if exists "first_name";`,
});
