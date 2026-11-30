// Lines (C-060): the list with only the shared address, waiting for the domain, and several lines;
// one line's page; and the same at a tablet and a computer.
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import { buffapeFlows, buffapeScenes } from './scenes-buffape.ts';

/** Whose each is (C-113): before anyone joins, the team is Maya alone; its addresses wear its mark. */
const mayaFace = { name: 'Maya Torres', hue: 32 };
const team = { kind: 'team', faces: [mayaFace], workspace: 'Lumen Notes' } as const;
const you = { kind: 'you', face: mayaFace } as const;

const row = (id: string, address: string, purpose: string, status: 'ready' | 'waiting') => ({
  id,
  address,
  purpose,
  status,
  owner: id === 'maya' ? you : team,
});

const shared = row(
  'shared',
  'lumen-notes@send.reach.example',
  'Until your domain is ready',
  'ready',
);
export const hello = (status: 'ready' | 'waiting') =>
  row('hello', 'hello@lumennotes.example', 'Sales', status);
export const support = (status: 'ready' | 'waiting') =>
  row('support', 'support@lumennotes.example', 'Support', status);
export const maya = (status: 'ready' | 'waiting') =>
  row('maya', 'maya@lumennotes.example', 'Own', status);

export const list = { ...shell, onOpen: tap, onAdd: tap, canAdd: true };

const purposes = [
  { id: 'sales', label: 'Sales' },
  { id: 'support', label: 'Support' },
  { id: 'signups', label: 'Social sign-ups' },
  { id: 'own', label: 'Your own line' },
];

const line = {
  ...shell,
  address: 'hello@lumennotes.example',
  status: 'ready',
  owner: team,
  purpose: 'sales',
  purposes,
  hours: 'Any time',
  can: 'Sends and receives email.',
  loginCodes: true,
  messages: [
    {
      id: 'm1',
      direction: 'in',
      who: 'Priya Nair',
      subject: 'Question about pricing',
      time: 'Nov 17, 11:20 AM',
    },
    {
      id: 'm2',
      direction: 'out',
      who: 'Priya Nair',
      subject: 'Re: Question about pricing',
      time: 'Nov 17, 11:41 AM',
    },
  ],
  onPurpose: tap,
};

const frames = ['tablet', 'desktop'] as const;

export const linesScenes: Scene[] = [
  ...withStates('lines-screen', 'Lines · several addresses', 'ShellLinesView', {
    ...list,
    note: 'ready',
    rows: [hello('ready'), support('ready'), maya('ready')],
  }),
  one('lines-empty', 'Lines · only the shared address', 'ShellLinesView', {
    ...list,
    note: 'shared',
    rows: [shared],
  }),
  one('lines-waiting', 'Lines · waiting for the domain', 'ShellLinesView', {
    ...list,
    note: 'waiting',
    rows: [shared, hello('waiting'), support('waiting'), maya('waiting')],
  }),
  one('lines-all-added', 'Lines · every address added', 'ShellLinesView', {
    ...list,
    note: 'ready',
    canAdd: false,
    rows: [
      hello('ready'),
      support('ready'),
      maya('ready'),
      row('signup', 'signup@lumennotes.example', 'Social sign-ups', 'ready'),
      row('news', 'news@lumennotes.example', 'Sales', 'ready'),
    ],
  }),
  ...withStates('line-screen', 'One line · login codes', 'ShellLineView', line),
  one('line-support', 'One line · hours', 'ShellLineView', {
    ...line,
    address: 'support@lumennotes.example',
    purpose: 'support',
    hours: 'Weekdays, 9:00 AM to 5:00 PM',
    loginCodes: false,
    messages: [
      {
        id: 'm3',
        direction: 'in',
        who: 'Tomas Rivera',
        subject: "I can't find my notes",
        time: 'Nov 17, 9:05 AM',
      },
    ],
  }),
  one('line-no-messages', 'One line · no messages yet', 'ShellLineView', {
    ...line,
    address: 'maya@lumennotes.example',
    owner: you,
    purpose: 'own',
    loginCodes: false,
    messages: [],
  }),
  one('line-waiting', 'One line · waiting for the domain', 'ShellLineView', {
    ...line,
    status: 'waiting',
    loginCodes: false,
    messages: [],
  }),
  ...frames.flatMap((f) => [
    {
      ...one(`${f}-lines`, `Lines · ${f}`, 'ShellLinesView', {
        ...list,
        note: 'ready',
        rows: [hello('ready'), support('ready'), maya('ready')],
      }),
      frame: f,
    } as Scene,
    { ...one(`${f}-line`, `One line · ${f}`, 'ShellLineView', line), frame: f } as Scene,
  ]),
  // BuffApe's own lines and Home (C-087).
  ...buffapeScenes,
];

export const linesFlows = [
  {
    key: 'see-and-name-lines',
    title: 'See and name her lines',
    steps: [
      { scene: 'lines-empty', caption: 'Before her domain: one shared address, said plainly.' },
      { scene: 'lines-waiting', caption: 'While the domain is checked: her addresses wait.' },
      { scene: 'lines-screen', caption: 'Ready: hello@, support@ and her own name.' },
      {
        scene: 'line-screen',
        caption: 'One line: purpose, hours, what it can do, its login codes.',
      },
      { scene: 'line-support', caption: 'Hours in words, and no owner choice until teams.' },
    ],
  },
  ...buffapeFlows,
];
