import { defineMigration } from '@buffcore/db';

// Written by hand (C-032): `ape migrate create` needs a database, which the coding turn does not have.
// What the AI's record needs beyond C-022's rows: when a filed mail was put back, and who sent a draft.
// Rows from before keep neither (null): a mail put back shows as it did, and a draft sent before says
// no name. The package's tests round-trip it.
export default defineMigration({
  name: '0010-ai-record',
  up: `alter table "conversations_ai_decision" add column "put_back_at" timestamptz null;
alter table "conversations_ai_draft" add column "sent_by" uuid null;`,
  down: `alter table "conversations_ai_draft" drop column if exists "sent_by";
alter table "conversations_ai_decision" drop column if exists "put_back_at";`,
});
