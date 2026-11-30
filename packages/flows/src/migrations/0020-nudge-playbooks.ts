import { defineMigration } from '@buffcore/db';

const when = { id: 'when', kind: 'when', detail: true };
const mail = (id: string, template: string) => ({
  id,
  kind: 'do',
  act: 'send',
  body: true,
  template,
});
const wait = (id: string, minutes: number) => ({ id, kind: 'do', act: 'wait', minutes });
const tell = { id: 'tell', kind: 'do', act: 'tell', detail: true };
const row = (key: string, position: number, steps: object[], settings: object) =>
  `(gen_random_uuid(), '${key}', 'founders', false, ${position}, '${JSON.stringify(steps)}'::jsonb, '${JSON.stringify(settings)}'::jsonb)`;

const email = (icon: string, event: string) => ({
  icon,
  channel: 'email',
  topic: 'updates',
  trigger: { kind: 'event', event },
});
const trial = row(
  'trial-ending',
  27,
  [
    when,
    mail('mail', 'trial-nudge'),
    wait('wait', 2880),
    { id: 'paid', kind: 'decide', nudgeCheck: true },
    {
      id: 'offer',
      kind: 'decide',
      options: [{ id: 'none' }, { id: 'month', topic: 'offers' }],
      chosen: 'none',
    },
    mail('mail-2', 'trial-follow-up'),
    tell,
  ],
  email('clock', 'trial_ended'),
);
const onboarding = row(
  'onboarding',
  28,
  [
    when,
    wait('wait', 1440),
    { id: 'first', kind: 'decide', nudgeCheck: true },
    mail('mail', 'first-note'),
    wait('wait-2', 4320),
    mail('mail-2', 'getting-started'),
    tell,
  ],
  email('footprints', 'signed_up'),
);

const insert =
  'insert into "flows_playbook_template" ("id", "key", "audience", "starter", "position", "steps", "settings") values';
const legacy = row('trial', 5, [when, { id: 'mail', kind: 'do', act: 'send', body: true }], {
  icon: 'tag',
  channel: 'email',
  topic: 'offers',
  needs: 'consent',
  trigger: {
    kind: 'time',
    at: '10:00',
    when: { kind: 'relative', days: -2, from: { data: 'trial_ends' } },
  },
});

export default defineMigration({
  name: '0020-nudge-playbooks',
  up: `
    delete from "flows_playbook_template" where "key" in ('trial', 'trial-month-off');
    ${insert} ${trial}, ${onboarding};
    update "flows_flow" set "state" = 'paused', "trigger_settings" = "trigger_settings" || '{"retiredTrial":true}'::jsonb
      where "playbook" in ('trial', 'trial-month-off') and "state" = 'on';
  `,
  down: `
    update "flows_flow" set "state" = 'paused' where "playbook" in ('trial-ending', 'onboarding');
    update "flows_run" set "state" = 'ended', "ended_at" = now(), "next_at" = null, "wait_event" = null
      where "state" in ('running', 'waiting', 'held') and "flow_id" in
        (select "id" from "flows_flow" where "playbook" in ('trial-ending', 'onboarding'));
    delete from "flows_playbook_template" where "key" in ('trial-ending', 'onboarding');
    ${insert} ${legacy};
    update "flows_flow" set "state" = 'on', "trigger_settings" = "trigger_settings" - 'retiredTrial'
      where "playbook" in ('trial', 'trial-month-off') and "trigger_settings" @> '{"retiredTrial":true}'::jsonb;
  `,
});
