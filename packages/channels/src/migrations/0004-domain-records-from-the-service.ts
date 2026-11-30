import { defineMigration } from '@buffcore/db';

/**
 * C-097: a domain's records are what the email service gave, not C-011's fixed three. A record has a
 * purpose and a place in the list instead of a key, may be an MX, and may have no value (a mail
 * server's SPF is its provider's own); a domain says which service gave them.
 *
 * The old rows were Reach's own placeholders, never a service's, so `up` clears them: a domain not
 * yet ready asks the service for its records again the next time it is named or checked, and a ready
 * one keeps its status. `down` clears them too, as the old shape cannot hold the new records.
 */
export default defineMigration({
  name: '0004-domain-records-from-the-service',
  up: `delete from "channels_domain_record";
alter table "channels_domain_record" drop constraint "channels_domain_record_key_check";
alter table "channels_domain_record" drop constraint "channels_domain_record_type_check";
alter table "channels_domain_record" drop column "key";
alter table "channels_domain_record" add column "purpose" text not null;
alter table "channels_domain_record" add column "position" int not null;
alter table "channels_domain_record" alter column "value" drop not null;
alter table "channels_domain_record" add constraint "channels_domain_record_purpose_check" check ("purpose" in ('sign', 'bounces', 'allowed', 'policy'));
alter table "channels_domain_record" add constraint "channels_domain_record_type_check" check ("type" in ('TXT', 'CNAME', 'MX'));
alter table "channels_domain" add column "service" text not null default 'smtp';
alter table "channels_domain" add constraint "channels_domain_service_check" check ("service" in ('ses', 'smtp'));`,
  down: `delete from "channels_domain_record";
alter table "channels_domain" drop constraint "channels_domain_service_check";
alter table "channels_domain" drop column "service";
alter table "channels_domain_record" drop constraint "channels_domain_record_type_check";
alter table "channels_domain_record" drop constraint "channels_domain_record_purpose_check";
alter table "channels_domain_record" drop column "position";
alter table "channels_domain_record" drop column "purpose";
alter table "channels_domain_record" add column "key" text not null;
alter table "channels_domain_record" alter column "value" set not null;
alter table "channels_domain_record" add constraint "channels_domain_record_key_check" check ("key" in ('verify', 'sign', 'replies'));
alter table "channels_domain_record" add constraint "channels_domain_record_type_check" check ("type" in ('TXT', 'CNAME'));`,
});
