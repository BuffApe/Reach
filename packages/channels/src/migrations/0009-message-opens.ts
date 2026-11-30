import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0009-message-opens',
  up: 'alter table "channels_message" add column "opened_at" timestamptz null;',
  down: 'alter table "channels_message" drop column "opened_at";',
});
