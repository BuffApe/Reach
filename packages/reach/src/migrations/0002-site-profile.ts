import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0002-site-profile',
  up: `create table "reach_site_profile" ("id" uuid not null, "account_id" uuid not null, "business_name" text not null, "line" text not null, "tone" text not null, "questions" jsonb not null, "source" text not null, "edited" boolean not null default false, "read_cost_cents" int not null default 0, primary key ("id"));
alter table "reach_site_profile" add constraint "reach_site_profile_account_id_unique" unique ("account_id");
alter table "reach_site_profile" add constraint "reach_site_profile_source_check" check ("source" in ('website', 'questions'));`,
  down: `drop table if exists "reach_site_profile" cascade;`,
});
