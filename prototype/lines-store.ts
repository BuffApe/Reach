/**
 * The lines slice of the prototype's store (C-060): which line is open, the purposes she named, and
 * the addresses she added. Which lines exist comes from her domain: the shared address until it is
 * ready, then hello, support and her own name. Pure like the rest.
 */
import type { BuffApeAction } from './buffape-store.ts';
import { bxAddable } from './data/buffape.ts';
import { addable, type Line, own, type Purpose, shared } from './data/lines.ts';
import type { DomainStatus } from './domain-store.ts';
import type { Screen } from './store.ts';

export interface Lines {
  /** The line open on its own page. */
  selected: string | null;
  /** The purposes she named, by line id; a line without one keeps its own. */
  purposes: Readonly<Record<string, Purpose>>;
  /** The ids of the addresses she added on her domain. */
  added: readonly string[];
  /** "Add an address" is open: one on her domain, or her Gmail or Outlook forwarded (C-099). */
  choosing: boolean;
  /**
   * Whose lines these are: left out, Maya's first-run addresses on her one domain; `buffape`,
   * BuffApe's own on its two domains (C-087, `data/buffape.ts`).
   */
  set?: 'buffape';
}

export const noLines: Lines = { selected: null, purposes: {}, added: [], choosing: false };

/** The line her Gmail or Outlook forwards into (C-099): it opens its own steps again. */
export const FORWARDED = 'forwarded';

export type LinesAction =
  | { type: 'lines-open'; id: string }
  | { type: 'lines-purpose'; id: string; purpose: Purpose }
  | { type: 'lines-add' }
  | { type: 'lines-choose'; open: boolean }
  | { type: 'lines-forward' }
  // BuffApe's own (C-087): whose phone it is, and a record that breaks on its product's domain.
  | BuffApeAction;

/** A line as the list shows it: ready now, or waiting for her domain. */
export interface ShownLine {
  line: Line;
  purpose: Purpose;
  status: 'ready' | 'waiting';
}

/** Is her own domain ready, so her own addresses work? */
export const domainReady = (status: DomainStatus) => status === 'ready';

/** She has started connecting it, so the addresses it brings show, waiting. */
const connecting = (status: DomainStatus) =>
  status === 'records' || status === 'checking' || status === 'waiting' || status === 'wrong';

/** The addresses "Add an address" offers, one at a time: Maya's, or BuffApe's (C-087). */
const poolOf = (l: Lines): readonly { id: string }[] => (l.set === 'buffape' ? bxAddable : addable);

/** The addresses she can still add on her ready domain. */
export const canAdd = (l: Lines) => poolOf(l).some((x) => !l.added.includes(x.id));

/** Every line, in the order both the app and the console list them. */
export function shownLines(l: Lines, status: DomainStatus): ShownLine[] {
  const show = (line: Line, st: ShownLine['status']): ShownLine => ({
    line,
    purpose: l.purposes[line.id] ?? line.purpose,
    status: st,
  });
  if (domainReady(status)) {
    const extra = addable.filter((x) => l.added.includes(x.id));
    return [...own, ...extra].map((x) => show(x, 'ready'));
  }
  return [show(shared, 'ready'), ...(connecting(status) ? own.map((x) => show(x, 'waiting')) : [])];
}

/** One line by id, with its purpose and whether it is ready. */
export const lineById = (l: Lines, status: DomainStatus, id: string | null) =>
  shownLines(l, status).find((x) => x.line.id === id) ?? shownLines(l, status)[0];

export function reduceLines(l: Lines, a: LinesAction, status: DomainStatus): Lines {
  switch (a.type) {
    case 'lines-open':
      return { ...l, selected: a.id };
    case 'lines-choose':
      return { ...l, choosing: a.open };
    case 'lines-forward':
      return { ...l, choosing: false };
    case 'lines-purpose':
      return { ...l, purposes: { ...l.purposes, [a.id]: a.purpose } };
    case 'lines-add': {
      if (!domainReady(status)) return { ...l, choosing: false };
      const next = poolOf(l).find((x) => !l.added.includes(x.id));
      return next
        ? { ...l, added: [...l.added, next.id], choosing: false }
        : { ...l, choosing: false };
    }
    default:
      // BuffApe's own take the page (`buffape-store.ts`).
      return l;
  }
}

/** The screen an action lands on: a line opens its page; adding one with no domain ready goes to the domain. */
export function linesScreen(a: LinesAction, status: DomainStatus): Screen | undefined {
  if (a.type === 'lines-open') return a.id === FORWARDED ? 'lines-forward' : 'line';
  if (a.type === 'lines-forward') return 'lines-forward';
  if (a.type === 'lines-add' && !domainReady(status)) return 'domain';
  return undefined;
}
