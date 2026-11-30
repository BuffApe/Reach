import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0009-look',
  // Layouts (one per domain, or the shared address) and signatures (one per person or line).
  up: `create table "flows_layout" ("id" uuid not null, "account_id" uuid not null, "domain_id" uuid null, "name" text not null, "style" text not null, "logo" boolean not null, "logo_from" text not null, "logo_file" text null, "updated_at" timestamptz not null, primary key ("id"));
create index "flows_layout_account_id_index" on "flows_layout" ("account_id");
alter table "flows_layout" add constraint "flows_layout_style_check" check ("style" in ('bold', 'soft', 'plain'));
alter table "flows_layout" add constraint "flows_layout_logo_from_check" check ("logo_from" in ('site', 'file'));
alter table "flows_layout" add constraint "flows_layout_account_id_domain_id_unique" unique ("account_id", "domain_id");
create table "flows_signature" ("id" uuid not null, "account_id" uuid not null, "owner_kind" text not null, "owner_id" uuid not null, "body" text not null, "updated_at" timestamptz not null, primary key ("id"));
create index "flows_signature_account_id_index" on "flows_signature" ("account_id");
alter table "flows_signature" add constraint "flows_signature_owner_kind_check" check ("owner_kind" in ('person', 'line'));
alter table "flows_signature" add constraint "flows_signature_account_id_owner_kind_owner_id_unique" unique ("account_id", "owner_kind", "owner_id");`,
  down: `drop table if exists "flows_signature" cascade;
drop table if exists "flows_layout" cascade;`,
});
