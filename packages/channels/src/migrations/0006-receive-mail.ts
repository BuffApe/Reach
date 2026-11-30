import { defineMigration } from '@buffcore/db';

/**
 * C-101: mail to her own domain comes in to Reach. A domain keeps whether "Catch everything else" is
 * on (off until the team turns it on). Its records gain two kinds of row of their own (the record
 * that brings mail in, and the provider's records she replaced, kept to put back) with the two
 * columns the receiving record needs: when it was asked for (from which the hour it may be missing
 * is counted) and what the last check found there instead.
 *
 * Expand only: two nullable columns, a column with a default, and a wider check on the purpose, so
 * every older row stays as it was and nothing is rewritten. `down` deletes the new kinds of row
 * first, since the old check cannot hold them.
 */
export default defineMigration({
  name: '0006-receive-mail',
  up: `alter table "channels_domain" add column "catch_all" boolean not null default false;
alter table "channels_domain_record" add column "since" timestamptz null;
alter table "channels_domain_record" add column "found" text null;
alter table "channels_domain_record" drop constraint "channels_domain_record_purpose_check";
alter table "channels_domain_record" add constraint "channels_domain_record_purpose_check" check ("purpose" in ('sign', 'bounces', 'allowed', 'policy', 'receive', 'undo'));`,
  down: `delete from "channels_domain_record" where "purpose" in ('receive', 'undo');
alter table "channels_domain_record" drop constraint "channels_domain_record_purpose_check";
alter table "channels_domain_record" add constraint "channels_domain_record_purpose_check" check ("purpose" in ('sign', 'bounces', 'allowed', 'policy'));
alter table "channels_domain_record" drop column "found";
alter table "channels_domain_record" drop column "since";
alter table "channels_domain" drop column "catch_all";`,
});
