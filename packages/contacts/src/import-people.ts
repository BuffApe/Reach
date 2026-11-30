import { normalizeEmail, normalizePhone } from './address.ts';
import { type ImportField, type ImportProblem, KINDS, type Kind } from './vocabulary.ts';

/** What a file's cell says about email. Anything we do not recognise is not an answer: never a yes. */
export type Said = 'agreed' | 'not-agreed' | 'stopped' | 'unknown';

const YES = new Set([
  'yes',
  'y',
  'true',
  '1',
  'agreed',
  'subscribed',
  'opted in',
  'opt-in',
  'sí',
  'si',
]);
const NO = new Set(['no', 'n', 'false', '0', 'not agreed', 'declined']);
const STOP = new Set(['unsubscribed', 'stop', 'stopped', 'opted out', 'opt-out', 'do not email']);

/** The consent column's cell as an answer: a yes, a no, a stop, or nothing said. */
export function saidBy(cell: string): Said {
  const word = cell.trim().toLowerCase();
  if (YES.has(word)) return 'agreed';
  if (STOP.has(word)) return 'stopped';
  if (NO.has(word)) return 'not-agreed';
  return 'unknown';
}

/** What a file's cell says a person is: one of the kinds in any case, or the plural of one; else nothing. */
export function kindFromCell(cell: string): Kind | null {
  const word = cell.trim().toLowerCase();
  return KINDS.find((kind) => word === kind || word === `${kind}s`) ?? null;
}

/** A row as read with the columns' meanings: what it gives for each field, and why it cannot be used. */
export interface ReadRow {
  row: number;
  problem: ImportProblem | null;
  email: string | null;
  name: string;
  phone: string | null;
  signedUp: Date | null;
  said: Said;
  /** What the kind column says they are (C-115); none when it says nothing we know. */
  kind: Kind | null;
}

const LOOKS_LIKE_EMAIL = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

/** The first non-empty cell of the columns that mean `field`. */
const cellFor = (cells: readonly string[], mapping: readonly ImportField[], field: ImportField) =>
  cells.find((cell, i) => mapping[i] === field && cell.trim() !== '')?.trim() ?? '';

/** A day written the way spreadsheets write it (2026-10-03), or null; a day to come is not a signup. */
function dayOf(text: string, now: Date): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}/.test(text)) return null;
  const day = new Date(text.length === 10 ? `${text}T12:00:00Z` : text);
  return Number.isNaN(day.getTime()) || day > now ? null : day;
}

/** Read one row of cells with what each column means. */
export function readRow(
  cells: readonly string[],
  row: number,
  mapping: readonly ImportField[],
  now: Date,
): ReadRow {
  const email = cellFor(cells, mapping, 'email');
  const phone = cellFor(cells, mapping, 'phone');
  return {
    row,
    problem: email === '' ? 'noEmail' : LOOKS_LIKE_EMAIL.test(email) ? null : 'notAnEmail',
    email: email === '' ? null : email,
    name: cellFor(cells, mapping, 'name'),
    phone: phone === '' || !normalizePhone(phone) ? null : phone,
    signedUp: dayOf(cellFor(cells, mapping, 'signedUp'), now),
    said: saidBy(cellFor(cells, mapping, 'consent')),
    kind: kindFromCell(cellFor(cells, mapping, 'kind')),
  };
}

/** One person in the file, however many rows wrote them down. */
export interface FilePerson {
  rows: ReadRow[];
  name: string;
  emails: string[];
  phones: string[];
  signedUp: Date | null;
  said: Said;
  kind: Kind | null;
}

/** What several rows of one person say: the careful reading wins, so a stop beats a no beats a yes. */
const ORDER: readonly Said[] = ['stopped', 'not-agreed', 'agreed', 'unknown'];
const strongest = (all: readonly Said[]): Said =>
  ORDER.find((said) => all.includes(said)) ?? 'unknown';

/**
 * The people in a file: rows that hold the same email address or phone number, however written, are
 * one person. A row we cannot use is not in any of them.
 */
export function peopleOf(read: readonly ReadRow[]): FilePerson[] {
  const usable = read.filter((row) => row.problem === null);
  const parent = usable.map((_, i) => i);
  const root = (i: number): number => {
    let at = i;
    while (parent[at] !== at) at = parent[at] as number;
    return at;
  };
  const owner = new Map<string, number>();
  usable.forEach((row, i) => {
    const keys = [
      `email:${normalizeEmail(row.email ?? '').normal}`,
      ...(row.phone ? [`phone:${normalizePhone(row.phone)?.normal}`] : []),
    ];
    for (const key of keys) {
      const seen = owner.get(key);
      if (seen === undefined) owner.set(key, i);
      else parent[root(i)] = root(seen);
    }
  });
  const groups = new Map<number, ReadRow[]>();
  for (const [i, row] of usable.entries()) {
    groups.set(root(i), [...(groups.get(root(i)) ?? []), row]);
  }
  return [...groups.values()].map((rows) => {
    const days = rows.flatMap((row) => (row.signedUp ? [row.signedUp.getTime()] : []));
    const unique = (list: (string | null)[]) => [...new Set(list.flatMap((item) => item ?? []))];
    return {
      rows,
      name: rows.find((row) => row.name)?.name ?? '',
      emails: unique(rows.map((row) => row.email)),
      phones: unique(rows.map((row) => row.phone)),
      signedUp: days.length ? new Date(Math.min(...days)) : null,
      said: strongest(rows.map((row) => row.said)),
      kind: rows.find((row) => row.kind)?.kind ?? null,
    };
  });
}
