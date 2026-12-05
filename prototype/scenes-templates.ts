// Templates (C-069), with transactional email through a flow: by purpose with the flows that use
// each, one template with the email as it arrives, a test send, versions, and what a save changes.
// Sample text. A flow and its template say the same subject, line and footer.
import {
  BALANCE,
  perEmail,
  RECEIPTS_SENT,
  SEND_CENTS,
  spentWords,
  UPDATE,
  usd,
} from './data/facts.ts';
import { sampleData } from './data/templates.ts';
import { inItNow, sampleNow } from './flow-now.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import { groups } from './scenes-template-rows.ts';

const lineOptions = [
  'hello@lumennotes.example',
  'billing@lumennotes.example',
  'support@lumennotes.example',
].map((id) => ({ id, label: id }));
const purposeOptions = [
  ['sales', 'Sales'],
  ['newsletter', 'Newsletter'],
  ['transactional', 'Receipts, codes and resets'],
  ['support', 'Support replies'],
  ['updates', 'Updates'],
].map(([id, label]) => ({ id, label }));

/** What a template costs: its own sends since the workspace began, from the one balance. */
export const costLine = (count: number) =>
  `Each email costs about ${perEmail('en-US')}, the same as all your emails (an update to ${UPDATE.agreed} people takes at most ${usd(SEND_CENTS)}). They add up in one running total, and a cent leaves your balance of ${usd(BALANCE)} each time it reaches one. ${count === 0 ? 'None has gone yet.' : `Since you started on Nov 14, 2026, ${count} sent: ${spentWords(count)}.`} At ${usd(0)} they wait, and go out when you add money.`;

const v = (name: string, state: string, value: string, source?: string) => ({
  name,
  state,
  value,
  source,
});
const person = 'From the person';
const event = 'From the event your product sends';
/** Password reset goes with her product's one call, so its link comes from that call (C-144). */
const call = 'From your product’s call';
const profile = 'From your site profile';

// The footer is one rule everywhere: a receipt, a code or a reset carries a link to preferences.
const email = {
  name: 'Lumen Notes',
  style: 'bold',
  logo: true,
  signature: 'Maya · Lumen Notes',
  address: '12 Main Street, Suite 4, Brooklyn, NY 11201',
  unsubscribe: 'Choose what you hear about',
  host: 'Sent with BuffApe Reach',
};
const facts = {
  who: 'The customer, when your product tells us an order was paid',
  link: 'Connected. It last told us something 6 minutes ago.',
  connected: true,
  cost: costLine(RECEIPTS_SENT),
};
export const template = {
  ...shell,
  name: 'Receipt',
  subject: 'Your receipt from {product}',
  body: 'Hi {first name}, thanks for your order. You paid {order total}.',
  variables: [
    v('first name', 'filled', 'Dana', person),
    v('order total', 'filled', sampleData['order total'] ?? '', event),
    v('product', 'filled', 'Lumen Notes', profile),
  ],
  line: 'billing@lumennotes.example',
  facts,
  usedBy: 'Receipt for every paid order',
  email,
  // What saving does, in one caption by Save (SEND-15).
  saveNote: 'Live for Receipt for every paid order as soon as you save. You can go back.',
  versions: [
    { n: 1, at: 'Nov 14, 2026', current: false },
    { n: 2, at: 'Nov 16, 2026', current: true },
  ],
  previewSubject: 'Your receipt from Lumen Notes',
  // The test goes where her replies arrive.
  me: 'maya@example.com',
  tested: false,
  changed: false,
  onSubject: tap,
  onBody: tap,
  onTest: tap,
  onUse: tap,
  onSave: tap,
};

/** The trial flow as it stands, and who in it is held for an empty "plan name". */
const trialNow = sampleNow('trial');
const held = trialNow.people.filter((x) => x.state === 'held').map((x) => x.name);
const heldNames = new Intl.ListFormat('en-US', { style: 'long', type: 'conjunction' }).format(held);
const trialBody =
  'Hi {first name}, your {plan name} trial has ended. Your notes are all still here: pick a plan and carry on where you left off. Reply if you want a hand choosing.';
const trial = {
  ...template,
  name: 'Trial ended',
  subject: 'Your trial has ended',
  body: trialBody,
  variables: [v('first name', 'filled', 'Dana', person), v('plan name', 'empty', '', person)],
  line: 'hello@lumennotes.example',
  facts: undefined,
  usedBy: 'Follow up after a trial ends',
  email: { ...email, unsubscribe: 'Unsubscribe or choose what you hear about' },
  heldText: `“plan name” is empty for ${held.length} people in “${trialNow.name}”: ${heldNames}. Their emails wait, so nothing goes out with a gap.`,
  fallback: '',
  onFallback: tap,
  // Who is in it now, by its rule: Ana paid and left, so she doesn't get these words.
  saveNote: `Live for ${trialNow.name} as soon as you save, for the ${inItNow(trialNow)} people waiting too. You can go back.`,
  versions: [{ n: 1, at: 'Nov 14, 2026', current: true }],
  previewSubject: 'Your trial has ended',
};

const list = { ...shell, groups, onOpen: tap, onNew: tap };
const withList = { ...template, list: { groups, onOpen: tap, onNew: tap, open: 'receipt' } };

export const templateScenes: Scene[] = [
  ...withStates('templates', 'Templates · by purpose', 'ShellTemplatesView', list),
  one(
    'transactional-email-through-a-flow',
    'Template · a receipt her product starts',
    'ShellTemplateView',
    template,
  ),
  one('template-held', 'Template · a variable is empty', 'ShellTemplateView', trial),
  one('template-fallback', 'Template · a word fills the empty value', 'ShellTemplateView', {
    ...trial,
    variables: [
      v('first name', 'filled', 'Dana', person),
      v('plan name', 'filled', 'current', person),
    ],
    heldText: '',
    fallback: 'current',
    changed: true,
  }),
  one('template-unknown', 'Template · an unknown variable', 'ShellTemplateView', {
    ...template,
    body: 'Hi {first name}, you paid {total}.',
    variables: [v('first name', 'filled', 'Dana', person), v('total', 'unknown', '')],
    changed: true,
  }),
  one('template-not-connected', 'Template · her product is not connected', 'ShellTemplateView', {
    ...template,
    name: 'Password reset',
    line: 'support@lumennotes.example',
    lines: lineOptions,
    onLine: tap,
    subject: 'Reset your password',
    // Its preview's inbox line is the reset's, not the receipt's it was drawn from (C-144).
    previewSubject: 'Reset your password',
    body: 'Hi {first name}, use this link to choose a new password: {reset link}',
    variables: [
      v('first name', 'filled', 'Dana', person),
      v('reset link', 'filled', 'https://lumennotes.example/reset/k7Qm', call),
    ],
    // Not connected, so no reset has gone: its cost says none has, like the list.
    facts: {
      ...facts,
      who: 'The person who asked, when your product tells us they forgot their password',
      link: 'Not connected. Nothing goes out until your product starts telling us.',
      connected: false,
      cost: costLine(0),
    },
    usedBy: 'No flow uses it yet',
    saveNote: 'No flow uses it yet, so saving changes nothing scheduled.',
    versions: [{ n: 1, at: 'Nov 14, 2026', current: true }],
  }),
  // An update her flow sends: as it arrives, its footer carries the unsubscribe (a receipt's doesn't).
  one('template-preview', 'Template · an update as it arrives', 'ShellTemplateView', {
    ...template,
    name: 'Welcome',
    subject: 'Welcome to {product}',
    body: 'Hi {first name}, welcome. Reply to this email and I will read it myself.',
    variables: [
      v('first name', 'filled', 'Dana', person),
      v('product', 'filled', 'Lumen Notes', profile),
    ],
    line: 'hello@lumennotes.example',
    facts: undefined,
    usedBy: 'Welcome new people',
    email: { ...email, unsubscribe: 'Unsubscribe or choose what you hear about' },
    saveNote: 'Live for Welcome new people as soon as you save. You can go back.',
    versions: [{ n: 1, at: 'Nov 14, 2026', current: true }],
    previewSubject: 'Welcome to Lumen Notes',
  }),
  one('template-tested', 'Template · test sent to her', 'ShellTemplateView', {
    ...template,
    tested: true,
  }),
  one('template-versions', 'Template · a new version saved', 'ShellTemplateView', {
    ...template,
    saved: { n: 3, back: 2 },
    versions: [
      { n: 1, at: 'Nov 14, 2026', current: false },
      { n: 2, at: 'Nov 16, 2026', current: false },
      { n: 3, at: 'Nov 18, 2026', current: true },
    ],
  }),
  one('template-new', 'Template · one she is adding', 'ShellTemplateView', {
    ...template,
    name: 'New template',
    onName: tap,
    purposes: purposeOptions,
    purpose: 'updates',
    onPurpose: tap,
    lines: lineOptions,
    onLine: tap,
    firstSave: true,
    subject: '',
    body: '',
    variables: [],
    line: 'hello@lumennotes.example',
    facts: undefined,
    usedBy: 'No flow uses it yet',
    email: { ...email, unsubscribe: 'Unsubscribe or choose what you hear about' },
    saveNote: 'No flow uses it yet, so saving changes nothing scheduled.',
    // Not saved yet: no versions, and nothing to test until its first save (C-135).
    versions: [],
    previewSubject: '',
  }),
  // On a tablet or a computer, the desk (SEND-13): the templates beside the open one.
  {
    ...one('tablet-template', 'Template · tablet', 'ShellTemplateView', withList),
    frame: 'tablet',
  } as Scene,
  {
    ...one(
      'desktop-template',
      'Template · desktop, beside the list',
      'ShellTemplateView',
      withList,
    ),
    frame: 'desktop',
  } as Scene,
  {
    ...one('desktop-templates', 'Templates · desktop, the desk', 'ShellTemplatesView', list),
    frame: 'desktop',
  } as Scene,
];

export const templateFlows = [
  {
    key: 'templates-and-receipts',
    title: 'Templates, and a receipt through a flow',
    steps: [
      {
        scene: 'templates',
        caption: 'By purpose: when each last went out, to how many, and which flows use it.',
      },
      {
        scene: 'transactional-email-through-a-flow',
        caption: 'A receipt: who gets it and when, her product, what it costs, and the line.',
      },
      {
        scene: 'template-preview',
        caption: 'An update as it arrives, its footer with the unsubscribe.',
      },
      { scene: 'template-tested', caption: 'A test sent to herself.' },
      {
        scene: 'template-held',
        caption: 'An empty value names the real people it holds, and where it comes from.',
      },
      { scene: 'template-fallback', caption: 'A word of her own fills the gap for everyone.' },
      { scene: 'template-versions', caption: 'Saved as a version, live now, with the way back.' },
      { scene: 'template-new', caption: 'She can add a template of her own.' },
    ],
  },
];
