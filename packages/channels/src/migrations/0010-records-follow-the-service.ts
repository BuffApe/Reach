import { defineMigration } from '@buffcore/db';

/**
 * C-139: a domain's records follow the email service in use. Resend joins SES and a mail server as a
 * service a domain's records can come from, and `records_at` is when its records were taken again,
 * so records asked again after a change of service get their hour to show up instead of being wrong
 * at once. A domain whose records are its first has none: its hour counts from when it was named.
 *
 * `down` takes Resend's domains back to the mail server's (both ask for the same two records).
 */
export default defineMigration({
  name: '0010-records-follow-the-service',
  up: `alter table "channels_domain" add column "records_at" timestamptz null;
alter table "channels_domain" drop constraint "channels_domain_service_check";
alter table "channels_domain" add constraint "channels_domain_service_check" check ("service" in ('ses', 'resend', 'smtp'));`,
  down: `update "channels_domain" set "service" = 'smtp' where "service" = 'resend';
alter table "channels_domain" drop constraint "channels_domain_service_check";
alter table "channels_domain" add constraint "channels_domain_service_check" check ("service" in ('ses', 'smtp'));
alter table "channels_domain" drop column "records_at";`,
});
