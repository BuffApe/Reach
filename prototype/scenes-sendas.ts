// Everyone's own address and sending as a teammate (C-113): Lines with own and shared addresses,
// her own address with nobody allowed, Sam allowed until a time, ended by itself, taken back, Sam
// trying after it ended (on her phone and on his), alone on the team, a shared address's sender
// name, Sam's own address, and the own address offered on Team. Sample text, in English.
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import { sendAsTeamScenes } from './scenes-sendas-team.ts';

const maya = { name: 'Maya Torres', first: 'Maya', hue: 32 };
const sam = { name: 'Sam Okafor', first: 'Sam', hue: 205 };
const face = (p: typeof maya) => ({ name: p.name, hue: p.hue });
const team = { kind: 'team', faces: [face(maya), face(sam)], workspace: 'Lumen Notes' };
const you = { kind: 'you', face: face(maya) };

const row = (id: string, purpose: string, owner: unknown, status = 'ready') => ({
  id,
  address: `${id}@lumennotes.example`,
  purpose,
  status,
  owner,
});
const rows = [
  row('hello', 'Sales', team),
  row('support', 'Support', team),
  row('maya', 'Own', you),
  row('sam', 'Own', { kind: 'mate', face: face(sam), first: 'Sam' }),
];
const lines = { ...shell, note: 'ready', canAdd: true, rows, onOpen: tap, onAdd: tap };

const until = [
  { id: 'tonight', label: 'Until 6:00 PM today' },
  { id: 'tomorrow', label: 'Until 6:00 PM tomorrow' },
  { id: 'friday', label: 'Until Friday, 6:00 PM' },
  { id: 'off', label: 'Until you turn it off' },
];
const sendAs = {
  viewer: 'owner',
  owner: maya,
  mate: sam,
  state: 'none',
  address: 'maya@lumennotes.example',
  untilOptions: until,
  selectedUntil: 'tomorrow',
  record: [],
  onUntil: tap,
  onGrant: tap,
  onTakeBack: tap,
  onAsk: tap,
  onInvite: tap,
};
const purposes = [
  { id: 'sales', label: 'Sales' },
  { id: 'support', label: 'Support' },
  { id: 'signups', label: 'Social sign-ups' },
  { id: 'own', label: 'Your own line' },
];
/** On a teammate's own address, what it is for is said from where you look: "Sam’s own line". */
const theirPurposes = (first: string) =>
  purposes.map((o) => (o.id === 'own' ? { ...o, label: `${first}’s own line` } : o));
const line = {
  ...shell,
  address: 'maya@lumennotes.example',
  status: 'ready',
  owner: you,
  purpose: 'own',
  purposes,
  hours: 'Any time',
  can: 'Sends and receives email.',
  messages: [],
  sendAs,
  onPurpose: tap,
};

/** What Sam sent as her, and the record of it, at the prototype's now (Nov 18, 4:20 AM). */
const used = {
  id: 'use-1',
  direction: 'out',
  who: 'Marcus Bell',
  subject: 'Re: A yearly plan for my team',
  time: 'Nov 18, 4:20 AM',
};
const granted = {
  id: 'grant-1-yes',
  kind: 'granted',
  when: 'Nov 18, 4:20 AM',
  until: 'Thu, Nov 19, 6:00 PM',
};
const sent = { id: 'use-1', kind: 'used', when: 'Nov 18, 4:20 AM', to: 'Marcus Bell' };
/** Yesterday's yes, 9 AM to 6 PM, which ended by itself after Sam answered Marcus. */
const yesterday = [
  { id: 'grant-1-end', kind: 'time', when: 'Nov 17, 6:00 PM' },
  { ...sent, when: 'Nov 17, 10:12 AM' },
  { ...granted, when: 'Nov 17, 9:00 AM', until: 'Tue, Nov 17, 6:00 PM' },
];
const tried = { id: 'try-1', kind: 'tried', when: 'Nov 18, 4:20 AM' };
const ended = {
  ...sendAs,
  state: 'ended',
  how: 'time',
  endedAt: 'Tue, Nov 17, 6:00 PM',
  record: yesterday,
};
const oldReply = { ...used, time: 'Nov 17, 10:12 AM' };

const mine = (props: Record<string, unknown>, messages: unknown[] = []) => ({
  ...line,
  messages,
  sendAs: { ...sendAs, ...props },
});

const hello = {
  ...line,
  address: 'hello@lumennotes.example',
  owner: team,
  purpose: 'sales',
  loginCodes: true,
  sendAs: undefined,
  sign: {
    writer: 'Sam at Lumen Notes',
    own: 'Lumen Notes',
    address: 'hello@lumennotes.example',
    selected: 'person',
    onSelect: tap,
  },
};

const framed = (
  f: 'tablet' | 'desktop',
  key: string,
  title: string,
  props: Record<string, unknown>,
): Scene => ({ ...one(key, title, 'ShellLineView', props), frame: f }) as Scene;

const allowedProps = mine(
  { state: 'allowed', until: 'Thu, Nov 19, 6:00 PM', record: [sent, granted] },
  [{ ...used, by: 'Sam' }],
);

export const sendAsScenes: Scene[] = [
  one('send-as', 'Lines · own and shared addresses', 'ShellLinesView', lines),
  one('send-as-lines-allowed', 'Lines · Sam may send as her', 'ShellLinesView', {
    ...lines,
    rows: rows.map((r) =>
      r.id === 'maya' ? { ...r, sendAs: { name: 'Sam', until: 'Thu, Nov 19, 6:00 PM' } } : r,
    ),
  }),
  one('send-as-lines-waiting', 'Lines · own addresses wait for the domain', 'ShellLinesView', {
    ...lines,
    note: 'waiting',
    rows: [
      {
        ...row('lumen-notes', 'Until your domain is ready', team),
        address: 'lumen-notes@send.reach.example',
      },
      ...rows.map((r) => ({ ...r, status: 'waiting' })),
    ],
  }),
  ...withStates('send-as-mine', 'Her address · nobody may send as her', 'ShellLineView', line),
  one('send-as-allowed', 'Her address · Sam may, until a time', 'ShellLineView', allowedProps),
  one('send-as-open', 'Her address · Sam may, until she turns it off', 'ShellLineView', {
    ...allowedProps,
    sendAs: { ...allowedProps.sendAs, until: null, selectedUntil: 'off' },
  }),
  one('send-as-ended', 'Her address · it ended by itself', 'ShellLineView', {
    ...line,
    messages: [{ ...oldReply, by: 'Sam' }],
    sendAs: ended,
  }),
  one('send-as-taken', 'Her address · she took it back', 'ShellLineView', {
    ...mine(
      {
        state: 'ended',
        how: 'taken',
        endedAt: 'Wed, Nov 18, 4:20 AM',
        // The old end goes with Take back: she picks the next one again.
        selectedUntil: '',
        record: [{ id: 'grant-1-end', kind: 'taken', when: 'Nov 18, 4:20 AM' }, sent, granted],
      },
      [{ ...used, by: 'Sam' }],
    ),
  }),
  one('send-as-tried-owner', 'Her address · Sam tried after it ended', 'ShellLineView', {
    ...line,
    messages: [{ ...oldReply, by: 'Sam' }],
    sendAs: { ...ended, triedAt: 'Wed, Nov 18, 4:20 AM', record: [tried, ...yesterday] },
  }),
  one('send-as-tried', 'Sam’s phone · he tried after it ended', 'ShellLineView', {
    ...line,
    owner: { kind: 'mate', face: face(maya), first: 'Maya' },
    purposes: theirPurposes('Maya'),
    messages: [oldReply],
    sendAs: {
      ...ended,
      viewer: 'teammate',
      mate: sam,
      triedAt: 'Wed, Nov 18, 4:20 AM',
      record: [tried, ...yesterday],
    },
  }),
  one('send-as-asked', 'Sam’s phone · he asked her again', 'ShellLineView', {
    ...line,
    owner: { kind: 'mate', face: face(maya), first: 'Maya' },
    purposes: theirPurposes('Maya'),
    messages: [oldReply],
    sendAs: { ...ended, viewer: 'teammate', asked: true, record: [tried, ...yesterday] },
  }),
  one('send-as-alone', 'Her address · nobody else on the team', 'ShellLineView', {
    ...line,
    sendAs: { ...sendAs, mate: null },
  }),
  one('send-as-shared', 'A shared address · its sender name', 'ShellLineView', hello),
  one('send-as-shared-own', 'A shared address · signed with its own name', 'ShellLineView', {
    ...hello,
    sign: { ...hello.sign, selected: 'address' },
  }),
  one('send-as-sam-line', 'Sam’s own address, seen by Maya', 'ShellLineView', {
    ...line,
    address: 'sam@lumennotes.example',
    owner: { kind: 'mate', face: face(sam), first: 'Sam' },
    purposes: theirPurposes('Sam'),
    sendAs: { ...sendAs, viewer: 'teammate', owner: sam, mate: maya },
  }),
  ...sendAsTeamScenes,
  framed('tablet', 'send-as-tablet', 'Her address · Sam may · tablet', allowedProps),
  framed('desktop', 'send-as-desktop', 'Her address · Sam may · computer', allowedProps),
];

export const sendAsFlows = [
  {
    key: 'send-on-my-behalf',
    title: 'My partner can send on my behalf, with my permission',
    steps: [
      { scene: 'send-as', caption: 'Lines: the team’s shared addresses, then each person’s own.' },
      { scene: 'send-as-offer', caption: 'Inviting Sam offers him sam@ on her domain.' },
      { scene: 'send-as-mine', caption: 'Her own address: only she sends from it.' },
      {
        scene: 'send-as-allowed',
        caption: 'She lets Sam, until 6 PM tomorrow. People see a normal email from Maya.',
      },
      { scene: 'send-as-lines-allowed', caption: 'Lines says so on her row.' },
      { scene: 'send-as-taken', caption: 'Take back ends it in one tap; the record keeps it.' },
      { scene: 'send-as-ended', caption: 'Or it ends by itself at its time.' },
      {
        scene: 'send-as-tried',
        caption: 'Sam tries after it ended: nothing goes, and he can ask.',
      },
      { scene: 'send-as-tried-owner', caption: 'Maya sees he tried, and can let him again.' },
      {
        scene: 'send-as-shared',
        caption: 'hello@ signs as “Sam at Lumen Notes”, or its own name.',
      },
    ],
  },
];
