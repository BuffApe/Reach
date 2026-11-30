import { defineMigration } from '@buffcore/db';

/**
 * C-117: keeping Google Workspace, Microsoft 365 or Zoho for some inboxes. A domain's records gain
 * two more kinds of row (`route`, the one route the provider is asked to add, and `kept`, each
 * address that stays at the provider) with the five columns the route needs: the provider's family,
 * what she pastes there, the test mail's address, when it was sent and when she freed the addresses
 * up.
 *
 * Expand only: five nullable columns and a wider check on the purpose, so every older row stays as
 * it was and nothing is rewritten. `down` deletes the new kinds of row first, since the old check
 * cannot hold them.
 */
export default defineMigration({
  name: '0007-keep-provider',
  up: `alter table "channels_domain_record" add column "family" text null;
alter table "channels_domain_record" add column "route" text null;
alter table "channels_domain_record" add column "test" text null;
alter table "channels_domain_record" add column "sent" timestamptz null;
alter table "channels_domain_record" add column "freed" timestamptz null;
alter table "channels_domain_record" drop constraint "channels_domain_record_purpose_check";
alter table "channels_domain_record" add constraint "channels_domain_record_purpose_check" check ("purpose" in ('sign', 'bounces', 'allowed', 'policy', 'receive', 'undo', 'route', 'kept'));`,
  down: `delete from "channels_domain_record" where "purpose" in ('route', 'kept');
alter table "channels_domain_record" drop constraint "channels_domain_record_purpose_check";
alter table "channels_domain_record" add constraint "channels_domain_record_purpose_check" check ("purpose" in ('sign', 'bounces', 'allowed', 'policy', 'receive', 'undo'));
alter table "channels_domain_record" drop column "freed";
alter table "channels_domain_record" drop column "sent";
alter table "channels_domain_record" drop column "test";
alter table "channels_domain_record" drop column "route";
alter table "channels_domain_record" drop column "family";`,
});
