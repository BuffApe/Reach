/**
 * The console's workspaces (C-128): every business on Reach, as Reach's staff see them. Made up,
 * never real people or businesses; Maya's Lumen Notes reads the same numbers as her own app.
 * Amounts are cents; `ape prototype data` reads this.
 */
import {
  harborEntries,
  kettleEntries,
  QUILL_JOINED,
  quillEntries,
  totalOf,
} from './console-ledgers.ts';
import { BALANCE } from './facts.ts';
import { NOW } from './ledger.ts';
import { maya, workspace } from './maya.ts';

export interface ConsoleWorkspace {
  id: string;
  name: string;
  owner: { name: string; email: string };
  lines: number;
  balanceCents: number;
  lastSent?: string;
  lastReceived?: string;
  /** When it signed up: where a workspace with no activity sits in the list, and says so. */
  joinedAt?: string;
}

/** When the staff read the list: the prototype's now. */
export const READ_AT = NOW;

/** Maya's workspace: her three lines and her balance, as her app shows them. */
export const lumen: ConsoleWorkspace = {
  id: workspace.id,
  name: workspace.name,
  owner: { name: maya.name, email: maya.email },
  lines: 3,
  balanceCents: BALANCE,
  lastSent: '2026-11-18T09:20:00Z',
  lastReceived: '2026-11-18T08:47:00Z',
  joinedAt: '2026-11-14T13:50:00Z',
};

/** A few others, each a different case: busy, low, empty, and just signed up (nothing sent yet). */
export const few: readonly ConsoleWorkspace[] = [
  lumen,
  {
    id: '01928c6e-7000-7000-8000-000000000101',
    name: 'Kettle & Crumb',
    owner: { name: 'Priya Raman', email: 'priya@kettlecrumb.example' },
    lines: 2,
    // Its ledger: $20 added, two sends since.
    balanceCents: totalOf(kettleEntries),
    lastSent: '2026-11-18T07:55:00Z',
    lastReceived: '2026-11-18T09:02:00Z',
    joinedAt: '2026-11-10T13:50:00Z',
  },
  {
    id: '01928c6e-7000-7000-8000-000000000102',
    name: 'Fernwood Yoga',
    owner: { name: 'Daniel Mensah', email: 'dan@fernwoodyoga.example' },
    lines: 1,
    balanceCents: 64,
    lastSent: '2026-11-17T19:02:00Z',
    lastReceived: '2026-11-18T06:15:00Z',
  },
  {
    id: '01928c6e-7000-7000-8000-000000000103',
    name: 'Harbor Bikes',
    owner: { name: 'Sofia Lindqvist', email: 'sofia@harborbikes.example' },
    lines: 4,
    // Its ledger: $10 added and spent to nothing, so it can't send.
    balanceCents: totalOf(harborEntries),
    lastSent: '2026-11-15T16:40:00Z',
    lastReceived: '2026-11-17T11:30:00Z',
    joinedAt: '2026-11-03T13:50:00Z',
  },
  {
    id: '01928c6e-7000-7000-8000-000000000104',
    name: 'Quill Studio',
    owner: { name: 'Tomás Ruiz', email: 'tomas@quillstudio.example' },
    lines: 0,
    // Just signed up: its starter credit, nothing sent or received.
    balanceCents: totalOf(quillEntries),
    joinedAt: QUILL_JOINED,
  },
];

const FIRST = ['Ana', 'Ben', 'Chloe', 'Dev', 'Elif', 'Femi', 'Grace', 'Hiro', 'Ines', 'Jonah'];
const LAST = ['Abara', 'Brandt', 'Costa', 'Dahl', 'Eze', 'Fischer', 'Gupta', 'Haddad'];
const WORD = ['Copper', 'Juniper', 'Saltwater', 'Northside', 'Bluebird', 'Granite', 'Willow'];
const KIND = ['Bakery', 'Studio', 'Supply', 'Clinic', 'Books', 'Coffee'];

/** Many: the few, then 37 more made from parts, each a little older than the one before. */
export const many: readonly ConsoleWorkspace[] = [
  ...few,
  ...Array.from({ length: 37 }, (_, i): ConsoleWorkspace => {
    const name = `${WORD[i % WORD.length]} ${KIND[(i * 5) % KIND.length]}`;
    const first = FIRST[i % FIRST.length] ?? 'Ana';
    const slug = name.toLowerCase().replace(/[^a-z]/g, '');
    const day = (h: number) => new Date(Date.parse('2026-11-15T12:00:00Z') - h * 3_600_000);
    return {
      id: `01928c6e-7000-7000-8000-${String(200 + i).padStart(12, '0')}`,
      name,
      owner: {
        name: `${first} ${LAST[i % LAST.length]}`,
        email: `${first.toLowerCase()}@${slug}.example`,
      },
      lines: (i * 3) % 5,
      balanceCents: ((i * 7919) % 4000) + (i % 9 === 0 ? -((i * 7919) % 4000) : 0),
      lastSent: day(i * 9).toISOString(),
      ...(i % 4 === 0 ? {} : { lastReceived: day(i * 9 - 3).toISOString() }),
    };
  }),
];

/** Where a workspace sits in the list: its newest activity, or its sign-up when it has none. */
export const activityOf = (w: ConsoleWorkspace): string =>
  [w.lastSent, w.lastReceived]
    .filter((x): x is string => !!x)
    .sort()
    .at(-1) ??
  w.joinedAt ??
  '';

/** Every workspace on Reach: more than one page. */
export const TOTAL = 148;

/** What staff search for, and what it finds: a word in names or owners' emails. */
export const search = (rows: readonly ConsoleWorkspace[], q: string) =>
  rows.filter(
    (w) =>
      w.name.toLowerCase().includes(q.toLowerCase()) || w.owner.email.includes(q.toLowerCase()),
  );
