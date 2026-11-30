import { createI18n } from '@buffcore/i18n';
import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { type Flow, FlowEntity, RunEntity, RunStepEntity, StepEntity } from './flow-entity.ts';
import { want } from './flow-step.ts';
import playbooks from './locales/playbook-en.ts';
import welcome from './locales/welcome-en.ts';
import { type PlaybookTemplate, PlaybookTemplateEntity } from './playbook-entity.ts';
import { detailView, listView, stepsView } from './playbook-read.ts';
import { welcomeDraft } from './welcome-draft.ts';
import { welcomeLine, welcomeLook } from './welcome-look.ts';

vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));
vi.mock('./welcome-draft.ts', () => ({ welcomeDraft: vi.fn() }));
vi.mock('./welcome-look.ts', () => ({ welcomeLine: vi.fn(), welcomeLook: vi.fn() }));
vi.mock('./look-frame.ts', () => ({ frameFor: vi.fn() }));

const template = {
  key: 'welcome',
  audience: 'founders',
  starter: false,
  settings: { icon: 'mail', channel: 'email', topic: 'updates' },
  steps: [
    { id: 'when', kind: 'when' },
    { id: 'mail-1', kind: 'do', act: 'send', body: true, detail: true },
    { id: 'mail-2', kind: 'do', act: 'send', body: true, detail: true },
  ],
} as PlaybookTemplate;
const t = createI18n({ catalogs: [{ en: { ...playbooks, ...welcome } }] }).forLocale('en');
const installed = {
  id: 'flow',
  accountId: 'team',
  name: 'Welcome series',
  playbook: 'welcome',
  state: 'on',
  triggerSettings: {},
  playbookRecipe: [
    { id: 'when', title: 'A sign-up' },
    { id: 'mail-1', title: 'Send “Edited”', body: 'Words' },
  ],
} as Flow;
const old = {
  ...installed,
  id: 'old',
  name: 'Welcome new people',
  playbook: null,
  triggerSettings: { event: 'signed_up' },
} as Flow;

function readContext(flow?: Flow, oldFlows: Flow[] = [], catalog = [template]) {
  const find = vi.fn(async (entity, where) => {
    if (entity === FlowEntity) return where.playbook === null ? oldFlows : flow ? [flow] : [];
    if (entity === StepEntity && where.flowId === old.id) {
      return [{ settings: { channel: 'email', transactional: false } }];
    }
    if (entity === RunEntity && flow && flow.state === 'on') {
      return [{ id: 'run', subjectId: 'ana', state: 'done' }];
    }
    if (entity === RunStepEntity && flow) {
      return [
        { runId: 'run', reason: 'sent', detail: { playbookStep: 'mail-1', message: 'message-1' } },
      ];
    }
    if (entity === PlaybookTemplateEntity) return catalog;
    return [];
  });
  return { t, em: { find, findOne: vi.fn().mockResolvedValue(null) } } as unknown as Ctx;
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(want).mockImplementation(async (_ctx, key) =>
    key === 'contacts.has_sign_ups' ? { done: { connected: true } as never } : { missing: key },
  );
  vi.mocked(welcomeLine).mockResolvedValue({ done: 'line' });
});

it('adds the sender and saved signature to a ready recipe and offers to take over a matching old flow', async () => {
  const wrongTrigger = { ...old, triggerSettings: { event: 'order_paid' } };
  const ctx = readContext(undefined, [wrongTrigger, old]);
  vi.mocked(welcomeLook).mockResolvedValue({
    address: 'hello@team.example',
    style: 'bold',
    frame: { signature: 'Maya', address: null, disclosure: null },
  });
  vi.mocked(welcomeDraft).mockResolvedValue(
    new Map([['mail-1', { id: 'mail-1', title: 'Send “Welcome”', body: 'A draft' }]]),
  );
  const detail = await detailView(ctx, 'team', template);
  expect(detail).toMatchObject({
    state: 'ready',
    welcome: { takeover: 'Welcome new people', takenOver: null, signature: 'Maya' },
    steps: [
      { id: 'when' },
      {
        id: 'mail-1',
        title: 'Send “Welcome”',
        body: 'A draft',
        detail: 'Right away · From hello@team.example',
      },
      { id: 'mail-2', detail: 'From hello@team.example' },
    ],
  });
});

it('keeps the catalog recipe when there is no line or Channels does not answer', async () => {
  const ctx = readContext();
  vi.mocked(welcomeLine)
    .mockResolvedValueOnce({ done: null })
    .mockResolvedValueOnce({ missing: 'channels' });
  for (let i = 0; i < 2; i += 1) {
    await expect(detailView(ctx, 'team', template)).resolves.toMatchObject({
      state: 'ready',
      welcome: { takeover: null, takenOver: null },
      steps: [
        { id: 'when' },
        { id: 'mail-1', detail: 'Right away' },
        { id: 'mail-2', detail: 'On day two' },
      ],
    });
  }
  expect(welcomeLook).not.toHaveBeenCalled();
});

it('uses the installed recipe during a pause and exposes Home’s summary only while running', async () => {
  const paused = { ...installed, state: 'paused' as const };
  const ctx = readContext(paused);
  vi.mocked(welcomeLine).mockResolvedValue({ done: null });
  await expect(detailView(ctx, 'team', template)).resolves.toMatchObject({
    state: 'off',
    steps: [{ title: 'A sign-up' }, { title: 'Send “Edited”' }],
    welcome: { takenOver: null, progress: { replied: 0 } },
  });
  expect(welcomeDraft).not.toHaveBeenCalled();

  const pausedList = await listView(ctx, 'team');
  expect(pausedList.items[0]).not.toHaveProperty('welcomeSummary');
  const running = readContext({
    ...installed,
    triggerSettings: { welcomeOldName: 'Welcome new people' },
  });
  await expect(detailView(running, 'team', template)).resolves.toMatchObject({
    state: 'on',
    counts: { finished: 1, sent: 1 },
    welcome: { takenOver: 'Welcome new people' },
  });
  const activeList = await listView(running, 'team');
  expect(activeList.items[0]).toMatchObject({
    state: 'on',
    welcomeSummary: { replied: 0, stopped: 0, latest: null },
  });
});

const beta = { ...template, key: 'beta-feedback', steps: [] };
const triage = { ...template, key: 'triage', starter: true, steps: [] };
const other = { ...template, key: 'review', audience: 'small-business' as const, steps: [] };
const trial = {
  ...template,
  key: 'trial',
  settings: { ...template.settings, needs: 'consent' as const, topic: 'offers' },
  steps: [
    {
      id: 'choose',
      kind: 'decide' as const,
      options: [{ id: 'quiet', rule: { tag: 'wrote-to-us' } }, { id: 'everyone' }],
      chosen: 'quiet',
    },
  ],
};

it('keeps each catalogue state, including sign-ups and the existing topic requirement', async () => {
  const ctx = readContext(undefined, [], [template, beta, triage, other, trial]);
  vi.mocked(want).mockImplementation(async (_ctx, key) => {
    if (key === 'contacts.has_sign_ups') return { done: { connected: false } as never };
    if (key === 'reach.get_site') return { done: { profile: { businessName: 'Lumen' } } as never };
    return { done: { items: [], nextCursor: null, total: 0 } as never };
  });
  const list = await listView(ctx, 'team');
  expect(list.items.map(({ key, state }) => [key, state])).toEqual([
    ['welcome', 'cannot'],
    ['beta-feedback', 'ready'],
    ['triage', 'starter'],
    ['review', 'later'],
    ['trial', 'cannot'],
  ]);
  await expect(detailView(ctx, 'team', beta)).resolves.toMatchObject({ overlapLimit: 5 });
  await expect(detailView(ctx, 'team', trial)).resolves.toMatchObject({
    need: { topic: 'offers', agreed: 0, askable: 0 },
    reachBy: { quiet: expect.anything() },
  });
  await expect(detailView(ctx, 'team', template)).resolves.toMatchObject({ needsSignUps: true });
  expect(welcomeDraft).not.toHaveBeenCalled();
  vi.mocked(want).mockResolvedValue({ done: { items: [], nextCursor: null, total: 7 } as never });
  await expect(detailView(ctx, 'team', trial)).resolves.toMatchObject({
    state: 'ready',
    need: null,
  });
});

it('keeps the saved choice and an added step when reopening a recipe', () => {
  const ctx = readContext();
  const flow = {
    ...installed,
    playbookRecipe: [
      { id: 'choose', title: 'Who gets it?', chosen: 'everyone' },
      { id: 'step-1', title: 'Tell me' },
    ],
  };
  expect(stepsView(ctx, trial, 'Lumen', flow)).toMatchObject([
    { title: 'Who gets it?', chosen: 'everyone' },
    { id: 'step-1', kind: 'do', title: 'Tell me' },
  ]);
  expect(stepsView(ctx, triage, 'Lumen').map((one) => one.id)).toEqual([
    'when',
    'sort',
    'file',
    'draft',
  ]);
});
