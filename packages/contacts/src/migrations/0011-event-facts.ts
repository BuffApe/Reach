import { defineMigration } from '@buffcore/db';

/**
 * C-135: an event's properties are facts her emails use, text of up to 200 characters each, where
 * they were short words before. The route checks each value; the table now keeps the whole set to
 * what twenty of them can be, so nothing stored around the route can grow past it.
 */
export default defineMigration({
  name: '0011-event-facts',
  up: `alter table "contacts_event" add constraint "contacts_event_props_size_check" check (octet_length("props"::text) <= 32768);`,
  down: `alter table "contacts_event" drop constraint if exists "contacts_event_props_size_check";`,
});
