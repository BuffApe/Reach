import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0003-first-email',
  up: `create table "reach_first_email" ("id" uuid not null, "account_id" uuid not null, "subject" text not null, "draft" text not null, "message_id" uuid null, "sent_at" timestamptz null, primary key ("id"));
alter table "reach_first_email" add constraint "reach_first_email_account_id_unique" unique ("account_id");`,
  down: `drop table if exists "reach_first_email" cascade;`,
});
