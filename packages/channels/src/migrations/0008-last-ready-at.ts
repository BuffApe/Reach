import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0008-last-ready-at',
  up: `alter table "channels_domain" add column "last_ready_at" timestamptz null;
update "channels_domain" set "last_ready_at" = coalesce("checked_at", "created_at") where "status" = 'ready';`,
  down: 'alter table "channels_domain" drop column "last_ready_at";',
});
