import { defineMigration } from '@buffcore/db';

/**
 * C-099: a line can be the address her Gmail or Outlook forwards into. It keeps the mailbox the mail
 * comes from and whose mailbox it is, both empty until she keeps the line. Expand only: two nullable
 * columns and a check on the provider, so every older row stays as it was and nothing is rewritten.
 */
export default defineMigration({
  name: '0005-forwarded-from',
  up: `alter table "channels_line" add column "forwarded_from" text null;
alter table "channels_line" add column "forwarded_via" text null;
alter table "channels_line" add constraint "channels_line_forwarded_via_check" check ("forwarded_via" in ('gmail', 'workspace', 'outlook', 'm365', 'other'));`,
  down: `alter table "channels_line" drop constraint "channels_line_forwarded_via_check";
alter table "channels_line" drop column "forwarded_via";
alter table "channels_line" drop column "forwarded_from";`,
});
