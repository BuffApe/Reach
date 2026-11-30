import { defineMigration } from '@buffcore/db';

// Written by hand (C-112): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for `AddressEntity.notSpam`, and the package's tests round-trip it.
export default defineMigration({
  name: '0007-not-spam',
  up: `alter table "contacts_address" add column "not_spam" boolean not null default false;`,
  down: `alter table "contacts_address" drop column "not_spam";`,
});
