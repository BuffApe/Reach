import { defineMigration } from '@buffcore/db';

// Written by hand (C-075): `ape migrate create` needs a database, which the coding turn does not have.
// It only adds: the two flags the sort sets on any mail, whatever its kind (about the law, about a
// child). A flagged mail follows its flag's locked dial and stays with a person. Rows from before
// are not flagged (false). The package's tests round-trip it.
export default defineMigration({
  name: '0011-ai-flags',
  up: `alter table "conversations_ai_decision" add column "legal" boolean not null default false;
alter table "conversations_ai_decision" add column "minor" boolean not null default false;`,
  down: `alter table "conversations_ai_decision" drop column if exists "minor";
alter table "conversations_ai_decision" drop column if exists "legal";`,
});
