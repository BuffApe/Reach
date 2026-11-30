/**
 * Lines with their owners (C-113): the team's shared addresses, her own, and each teammate's own
 * address on her domain, offered when they were invited. A teammate's address follows hers: it
 * waits while her domain is checked, and is ready when it is.
 */
import { hueOf } from '../design/components/Face.tsx';
import type { Line, Purpose } from './data/lines.ts';
import { maya } from './data/maya.ts';
import { samHue } from './data/send-as.ts';
import { type Member, sam } from './data/team.ts';
import { type ShownLine, shownLines } from './lines-store.ts';
import { offered } from './sendas-store.ts';
import type { Page } from './store.ts';

/** Whose a line is: the team's, or one member's own. */
export type Owner = { kind: 'team' } | { kind: 'member'; member: Member };

export interface OwnedLine extends ShownLine {
  owner: Owner;
}

/**
 * A member's first name, or, when an invite's address is all there is, its part before the @ and
 * before any dot in it ("sam.okafor@example.com" is Sam).
 */
export function firstOf(m: { name: string; email: string }): string {
  const word = m.name.split(/\s+/)[0] ?? '';
  const first = word.includes('@') ? (word.split('@')[0]?.split(/[._+-]/)[0] ?? '') : word;
  return first.charAt(0).toLocaleUpperCase() + first.slice(1);
}

/** The part before the @ of a teammate's own address: their first name, in small letters. */
export const localOf = (m: { name: string; email: string }): string =>
  firstOf(m)
    .toLowerCase()
    .replace(/[^a-z0-9.-]/g, '');

/** A member's face hue: Sam's as the desk draws him (an Owner in his own workspace too), hers, or one from the name. */
export function hueOfMember(m: { name: string; role?: string }): number {
  if (m.name === sam.name) return samHue;
  return m.role === 'owner' ? maya.hue : hueOf(m.name);
}

/** Each teammate who sends (not a Watcher) and kept the address offered gets one of their own. */
export function memberLines(page: Page): { line: Line; member: Member }[] {
  return page.team.members
    .filter((m) => m.role === 'teammate' && offered(page.sendAs, m.email))
    .map((member) => {
      const local = localOf(member);
      const purpose: Purpose = 'own';
      return { member, line: { id: local, local, purpose, hours: { kind: 'any' }, messages: [] } };
    });
}

/** Every line with its owner: shared ones and hers as Lines has them, then each teammate's. */
export function ownedLines(page: Page): OwnedLine[] {
  const base = shownLines(page.lines, page.domain.status);
  const owner = page.team.members.find((m) => m.role === 'owner');
  const hers = base.find((x) => x.line.id === 'maya');
  const mine = (line: Line): Owner =>
    line.id === 'maya' && owner ? { kind: 'member', member: owner } : { kind: 'team' };
  const theirs: OwnedLine[] = hers
    ? memberLines(page).map(({ line, member }) => ({
        line,
        purpose: page.lines.purposes[line.id] ?? line.purpose,
        status: hers.status,
        owner: { kind: 'member', member },
      }))
    : [];
  return [...base.map((x) => ({ ...x, owner: mine(x.line) })), ...theirs];
}

/** One line by id, with its owner; the first when the id is gone (a teammate removed, say). */
export const ownedLine = (page: Page, id: string | null): OwnedLine | undefined =>
  ownedLines(page).find((x) => x.line.id === id) ?? ownedLines(page)[0];
