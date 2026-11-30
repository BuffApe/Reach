import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0005-topics',
  up: `create table "contacts_topic" ("id" uuid not null, "account_id" uuid not null, "slug" text not null, "name" text not null default '', "about" text not null default '', "starter" boolean not null default false, "removed_at" timestamptz null, "created_at" timestamptz not null, primary key ("id"));
create index "contacts_topic_account_id_index" on "contacts_topic" ("account_id");
alter table "contacts_topic" add constraint "contacts_topic_account_id_slug_unique" unique ("account_id", "slug");
alter table "contacts_consent" add column "topic" text null;
create index "contacts_consent_topic_index" on "contacts_consent" ("topic");
insert into "contacts_consent" ("id", "account_id", "contact_id", "channel", "topic", "state", "source", "evidence", "at", "created_at")
select gen_random_uuid(), c."account_id", c."contact_id", 'email', t."topic", 'agreed', c."source", c."evidence", c."at", now()
  from (select distinct on ("contact_id") * from "contacts_consent"
         where "channel" = 'email' and "state" = 'agreed' and "source" in ('import', 'event', 'owner')
         order by "contact_id", "at" desc, "id" desc) c
  cross join (values ('newsletter'), ('updates')) as t("topic");`,
  // Going back drops what only topics wrote: a topic's answers are rows that would read as the channel's.
  down: `delete from "contacts_consent" where "topic" is not null;
drop index if exists "contacts_consent_topic_index";
alter table "contacts_consent" drop column "topic";
drop table if exists "contacts_topic" cascade;`,
});
