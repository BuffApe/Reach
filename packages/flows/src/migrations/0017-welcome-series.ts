import { defineMigration } from '@buffcore/db';

const steps = [
  { id: 'when', kind: 'when', detail: true },
  { id: 'mail-1', kind: 'do', act: 'send', body: true, detail: true },
  { id: 'wait-1', kind: 'do', act: 'wait', minutes: 2880 },
  { id: 'opened', kind: 'decide', detail: true, unopened: true },
  { id: 'mail-2', kind: 'do', act: 'send', body: true, detail: true },
  { id: 'wait-2', kind: 'do', act: 'wait', minutes: 7200 },
  { id: 'mail-3', kind: 'do', act: 'send', body: true, detail: true },
  { id: 'tell', kind: 'do', act: 'tell', detail: true },
];

const welcome = {
  icon: 'mail',
  channel: 'email',
  topic: 'updates',
  trigger: { kind: 'event', event: 'signed_up' },
};

/** Swap the catalog row. Installed first-week flows keep their own recipe and state. */
export default defineMigration({
  name: '0017-welcome-series',
  up: `insert into "flows_playbook_template" ("id", "key", "audience", "starter", "position", "steps", "settings") values
(gen_random_uuid(), 'welcome', 'founders', false, 0, '${JSON.stringify(steps)}'::jsonb, '${JSON.stringify(welcome)}'::jsonb);
delete from "flows_playbook_template" where "key" = 'checkin';`,
  down: `update "flows_flow" set "state" = 'paused' where "playbook" = 'welcome';
update "flows_run" set "state" = 'ended', "ended_at" = now(), "next_at" = null, "wait_event" = null
where "state" in ('running', 'waiting', 'held') and "flow_id" in (select "id" from "flows_flow" where "playbook" = 'welcome');
delete from "flows_playbook_template" where "key" = 'welcome';
insert into "flows_playbook_template" ("id", "key", "audience", "starter", "position", "steps", "settings") values
(gen_random_uuid(), 'checkin', 'founders', false, 3, '[{"id":"when","kind":"when","detail":true},{"id":"wait","kind":"do","act":"wait","minutes":10080},{"id":"who","kind":"decide","options":[{"id":"quiet","rule":{"tag":"wrote-to-us"}},{"id":"all"}],"chosen":"quiet"},{"id":"mail","kind":"do","act":"send","body":true},{"id":"tell","kind":"do","act":"tell","detail":true}]'::jsonb, '{"icon":"sprout","channel":"email","topic":"updates","trigger":{"kind":"event","event":"signed_up"}}'::jsonb);`,
});
