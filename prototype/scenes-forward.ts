// Keep using Gmail or Outlook (C-099): "Add an address" asks which; the providers; Gmail's three
// steps waiting for its confirmation, a test too early, its code caught, the test back; Outlook,
// Microsoft 365 with its admin note, a provider we don't know, Google Workspace on her own domain,
// offline; the kept line opened again, its mailbox fixed; and the line kept on Lines. Phone, then
// the code at a computer. Sample text, in English.
import en from '../apps/app/src/i18n/en.ts';
import { forwarded, providers, reachAddress } from './data/forward.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { hello, list, maya, support } from './scenes-lines.ts';

const name = (id: (typeof providers)[number]['id']) => en[`app.forward.provider.${id}`];

const base = {
  ...shell,
  // A task over Lines: on a computer the sheet sits over the lines she has.
  behind: { ...list, note: 'ready', rows: [hello('ready'), support('ready'), maya('ready')] },
  providers: providers.map((p) => ({ id: p.id, label: name(p.id) })),
  from: forwarded.from,
  reach: reachAddress,
  replies:
    'Your replies go out from your Reach address with your name, and their next reply comes straight to Reach.',
  test: 'none',
  onClose: tap,
  onProvider: tap,
  onFrom: tap,
  onSettings: tap,
  onCopy: tap,
  onTest: tap,
  onKeep: tap,
};

const provider = (id: (typeof providers)[number]['id']) => {
  const p = providers.find((x) => x.id === id) ?? providers[0];
  return { id, label: name(id), family: p?.family, confirms: p?.confirms, m365: id === 'm365' };
};
const gmail = { ...base, provider: provider('gmail') };
const code = { ...gmail, code: forwarded.code };

const choosing = one(
  'lines-add-choice',
  'Lines · add an address, or keep Gmail',
  'ShellLinesView',
  {
    ...list,
    note: 'ready',
    rows: [hello('ready'), support('ready'), maya('ready')],
    onForward: tap,
    onChoose: tap,
    choosing: true,
  },
);

const phone: Scene[] = [
  choosing,
  one('forward-pick', 'Gmail or Outlook · where is your mail now?', 'ShellForwardView', {
    ...base,
    from: '',
  }),
  one('forward-gmail', 'Gmail or Outlook · Gmail’s three steps', 'ShellForwardView', gmail),
  one(
    'forward-gmail-early',
    'Gmail or Outlook · a test before Gmail is confirmed',
    'ShellForwardView',
    {
      ...gmail,
      test: 'missing',
    },
  ),
  one('forward-gmail-code', 'Gmail or Outlook · Gmail’s code, caught', 'ShellForwardView', code),
  one('forward-works', 'Gmail or Outlook · the test came back', 'ShellForwardView', {
    ...code,
    test: 'arrived',
  }),
  one('forward-outlook', 'Gmail or Outlook · Outlook’s steps', 'ShellForwardView', {
    ...base,
    from: 'maya.torres@outlook.example',
    provider: provider('outlook'),
  }),
  one('forward-m365', 'Gmail or Outlook · Microsoft 365, ask your admin', 'ShellForwardView', {
    ...base,
    from: 'maya@lumen-legacy.example',
    provider: provider('m365'),
  }),
  one('forward-other', 'Gmail or Outlook · another provider', 'ShellForwardView', {
    ...base,
    from: 'maya@fastbox.example',
    provider: provider('other'),
    onSettings: undefined,
  }),
  one(
    'forward-own-domain',
    'Gmail or Outlook · Google Workspace on her domain',
    'ShellForwardView',
    {
      ...base,
      from: 'maya@lumennotes.example',
      provider: provider('workspace'),
      replies: 'Your replies go out as maya@lumennotes.example.',
    },
  ),
  one('forward-offline', 'Gmail or Outlook · offline', 'ShellForwardView', {
    ...code,
    offline: true,
  }),
  one('forward-kept', 'Gmail or Outlook · the kept line, opened again', 'ShellForwardView', {
    ...code,
    test: 'arrived',
    kept: true,
  }),
  one('lines-forwarded', 'Lines · forwarded from Gmail', 'ShellLinesView', {
    ...list,
    note: 'ready',
    rows: [
      hello('ready'),
      support('ready'),
      maya('ready'),
      {
        id: 'forwarded',
        address: forwarded.from,
        purpose: 'Forwarded from Gmail',
        status: 'ready',
        owner: maya('ready').owner,
      },
    ],
    onForward: undefined,
  }),
];

const wide: Scene[] = [
  {
    ...one(
      'forward-gmail-code-desktop',
      'Gmail or Outlook · computer, Gmail’s code',
      'ShellForwardView',
      code,
    ),
    frame: 'desktop',
  } as Scene,
];

export const forwardScenes: Scene[] = [...phone, ...wide];

export const forwardFlows = [
  {
    key: 'keep-gmail',
    title: 'Keep using Gmail',
    steps: [
      { scene: 'lines-add-choice', caption: 'Add an address: one on her domain, or keep Gmail.' },
      { scene: 'forward-pick', caption: 'Where her mail is now. No password, ever.' },
      { scene: 'forward-gmail', caption: 'Three plain steps; Reach waits for Gmail’s email.' },
      { scene: 'forward-gmail-early', caption: 'A test before it is confirmed doesn’t come back.' },
      {
        scene: 'forward-gmail-code',
        caption: 'Gmail’s confirmation lands in Reach: its code shows.',
      },
      { scene: 'forward-works', caption: 'The test came back: forwarding works.' },
      { scene: 'lines-forwarded', caption: 'Kept as a line: forwarded from Gmail.' },
    ],
  },
];
