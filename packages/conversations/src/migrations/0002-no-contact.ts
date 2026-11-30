import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0002-no-contact',
  up: `alter table "conversations_thread" add column "no_contact" boolean not null default false;`,
  down: `alter table "conversations_thread" drop column "no_contact";`,
});
