import { defineMigration } from '@buffcore/db';

export default defineMigration({
  name: '0019-once-playbooks',
  up: `
    alter table "flows_update" add column "playbook" text null, add column "investor" jsonb null;
    update "flows_playbook_template"
      set "key" = 'beta-feedback', "settings" = "settings" || '{"icon":"lightbulb"}'::jsonb
      where "key" = 'beta';
    update "flows_flow" set "playbook" = 'beta-feedback' where "playbook" = 'beta';
    insert into "flows_playbook_template" ("id", "key", "audience", "starter", "position", "steps", "settings")
      values
        ('019ac036-0000-7000-8000-000000000001', 'launch', 'founders', false, 25, '[]', '{"icon":"flag","channel":"email"}'),
        ('019ac036-0000-7000-8000-000000000002', 'investor', 'founders', false, 26, '[]', '{"icon":"trending-up","channel":"email"}');
  `,
  down: `
    delete from "flows_playbook_template" where "key" in ('launch', 'investor');
    update "flows_playbook_template"
      set "key" = 'beta', "settings" = "settings" || '{"icon":"circle-help"}'::jsonb
      where "key" = 'beta-feedback';
    update "flows_flow" set "playbook" = 'beta' where "playbook" = 'beta-feedback';
    delete from "flows_run_step" where "run_id" in (
      select r."id" from "flows_run" r join "flows_update" u on u."flow_id" = r."flow_id" where u."investor" is not null);
    delete from "flows_run" where "flow_id" in (select "flow_id" from "flows_update" where "investor" is not null);
    delete from "flows_step" where "flow_id" in (select "flow_id" from "flows_update" where "investor" is not null);
    delete from "flows_flow" where "id" in (select "flow_id" from "flows_update" where "investor" is not null);
    delete from "flows_update_delivery" where "update_id" in (select "id" from "flows_update" where "investor" is not null);
    delete from "flows_update" where "investor" is not null;
    alter table "flows_update" drop column "investor", drop column "playbook";
  `,
});
