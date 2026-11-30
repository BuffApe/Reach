import { defineMigration } from '@buffcore/db';

// Written by hand (C-112): `ape migrate create` needs a database, which the coding turn does not have.
// It is the shape the generator writes for the new columns, and the package's tests round-trip it.
export default defineMigration({
  name: '0005-mail',
  up: `alter table "conversations_item" add column "mail" jsonb null;
alter table "conversations_thread" add column "spam" boolean not null default false;
alter table "conversations_thread" add column "show_images" boolean not null default false;`,
  down: `alter table "conversations_thread" drop column "show_images";
alter table "conversations_thread" drop column "spam";
alter table "conversations_item" drop column "mail";`,
});
