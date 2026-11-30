import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0002-file-and-fact',
  up: `alter table "knowledge_document" drop constraint if exists "knowledge_document_kind_check";
alter table "knowledge_document" add constraint "knowledge_document_kind_check" check ("kind" in ('website', 'price', 'policy', 'tone', 'file', 'fact'));`,
  // A file or a fact has no kind to go back to: it is kept as a policy, never dropped.
  down: `update "knowledge_document" set "kind" = 'policy' where "kind" in ('file', 'fact');
alter table "knowledge_document" drop constraint if exists "knowledge_document_kind_check";
alter table "knowledge_document" add constraint "knowledge_document_kind_check" check ("kind" in ('website', 'price', 'policy', 'tone'));`,
});
