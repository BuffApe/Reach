import { defineMigration } from '@buffcore/db';

// Written by hand (C-114): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for the new column, and the package's tests round-trip it.
export default defineMigration({
  name: '0007-note-mentions',
  up: `alter table "conversations_note" add column "mentions" jsonb not null default '[]';`,
  down: `alter table "conversations_note" drop column "mentions";`,
});
