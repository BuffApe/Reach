import { defineMigration } from '@buffcore/db';

/** One row of the ready-made list, as it is written when this migration runs (never read from the code). */
interface Seed {
  key: string;
  audience: 'founders' | 'small-business';
  starter?: boolean;
  steps: object[];
  settings: object;
}

const fromNow = { id: 'when', kind: 'when', detail: true };
const tell = { id: 'tell', kind: 'do', act: 'tell', detail: true };
const wait = (minutes: number) => ({ id: 'wait', kind: 'do', act: 'wait', minutes });
const mail = { id: 'mail', kind: 'do', act: 'send', body: true };
const founders = 'founders';

const SEEDS: Seed[] = [
  {
    key: 'triage',
    audience: founders,
    starter: true,
    steps: [
      { id: 'when', kind: 'when' },
      { id: 'sort', kind: 'decide' },
      { id: 'draft', kind: 'do', act: 'other' },
    ],
    settings: { icon: 'inbox', channel: 'email' },
  },
  {
    key: 'check',
    audience: founders,
    starter: true,
    steps: [
      { id: 'when', kind: 'when' },
      { id: 'check', kind: 'decide' },
      { id: 'hold', kind: 'do', act: 'other' },
    ],
    settings: { icon: 'shield-check', channel: 'email' },
  },
  {
    key: 'checkin',
    audience: founders,
    steps: [
      fromNow,
      wait(10_080),
      {
        id: 'who',
        kind: 'decide',
        options: [{ id: 'quiet', rule: { tag: 'wrote-to-us' } }, { id: 'all' }],
        chosen: 'quiet',
      },
      mail,
      tell,
    ],
    settings: {
      icon: 'sprout',
      channel: 'email',
      topic: 'updates',
      trigger: { kind: 'event', event: 'signed_up' },
    },
  },
  {
    key: 'beta',
    audience: founders,
    steps: [fromNow, wait(20_160), mail, tell],
    settings: {
      icon: 'circle-help',
      channel: 'email',
      topic: 'updates',
      trigger: { kind: 'event', event: 'beta_joined' },
    },
  },
  {
    key: 'trial',
    audience: founders,
    steps: [{ id: 'when', kind: 'when', detail: true }, mail],
    settings: {
      icon: 'tag',
      channel: 'email',
      topic: 'offers',
      needs: 'consent',
      trigger: {
        kind: 'time',
        at: '10:00',
        when: { kind: 'relative', days: -2, from: { data: 'trial_ends' } },
      },
    },
  },
  {
    key: 'review',
    audience: 'small-business',
    steps: [{ id: 'when', kind: 'when' }, wait(4_320), { id: 'mail', kind: 'do', act: 'send' }],
    settings: { icon: 'message-square-text', channel: 'email', topic: 'updates' },
  },
  {
    key: 'winback',
    audience: 'small-business',
    steps: [
      { id: 'when', kind: 'when' },
      { id: 'mail', kind: 'do', act: 'send' },
    ],
    settings: { icon: 'tag', channel: 'email', topic: 'offers' },
  },
  {
    key: 'missed',
    audience: 'small-business',
    steps: [
      { id: 'when', kind: 'when' },
      { id: 'text', kind: 'do', act: 'send' },
    ],
    settings: { icon: 'bell', channel: 'text' },
  },
];

const literal = (value: object) => `'${JSON.stringify(value).replaceAll("'", "''")}'::jsonb`;

const rows = SEEDS.map(
  (one, at) =>
    `(gen_random_uuid(), '${one.key}', '${one.audience}', ${one.starter ? 'true' : 'false'}, ${at + 1}, ${literal(one.steps)}, ${literal(one.settings)})`,
).join(',\n');

/**
 * Ready-made playbooks (C-033): the table of templates, with the founding team's five and the three for
 * a shop, a salon or a clinic that come after the first release; and the two columns that say which
 * playbook a flow is a copy of and the recipe as the owner kept it.
 */
export default defineMigration({
  name: '0014-playbooks',
  up: `create table "flows_playbook_template" ("id" uuid not null, "key" text not null, "audience" text not null, "starter" boolean not null default false, "position" int not null, "steps" jsonb not null, "settings" jsonb not null, primary key ("id"));
alter table "flows_playbook_template" add constraint "flows_playbook_template_audience_check" check ("audience" in ('founders', 'small-business'));
alter table "flows_playbook_template" add constraint "flows_playbook_template_key_unique" unique ("key");
insert into "flows_playbook_template" ("id", "key", "audience", "starter", "position", "steps", "settings") values
${rows};
alter table "flows_flow" add column "playbook" text null, add column "playbook_recipe" jsonb null;
alter table "flows_flow" add constraint "flows_flow_account_id_playbook_unique" unique ("account_id", "playbook");`,
  // Going back drops the templates, and the flows that were made from them: a flow with no playbook to say
  // what it is a copy of is not the one the owner turned on, and its runs go with it.
  down: `delete from "flows_run_step" where "run_id" in (select r."id" from "flows_run" r join "flows_flow" f on f."id" = r."flow_id" where f."playbook" is not null);
delete from "flows_run" where "flow_id" in (select "id" from "flows_flow" where "playbook" is not null);
delete from "flows_step" where "flow_id" in (select "id" from "flows_flow" where "playbook" is not null);
delete from "flows_flow" where "playbook" is not null;
alter table "flows_flow" drop constraint "flows_flow_account_id_playbook_unique";
alter table "flows_flow" drop column "playbook_recipe", drop column "playbook";
drop table if exists "flows_playbook_template" cascade;`,
});
