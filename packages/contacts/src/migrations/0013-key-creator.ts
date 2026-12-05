import { defineMigration } from '@buffcore/db';

/**
 * C-137: her product's key keeps who made it, so an email her product sends with it can say whose key
 * it was. Only adds: a key made before this names no one.
 */
export default defineMigration({
  name: '0013-key-creator',
  up: `alter table "contacts_event_source" add column "created_by" uuid null;`,
  down: `alter table "contacts_event_source" drop column if exists "created_by";`,
});
