import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0005-knowledge-moved',
  up: `alter table "reach_site_profile" add column "knowledge_moved_at" timestamptz null;`,
  down: `alter table "reach_site_profile" drop column if exists "knowledge_moved_at";`,
});
