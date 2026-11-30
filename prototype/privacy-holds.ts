/**
 * What Reach holds about one person (C-042), counted from the page itself: their record in her
 * list (its addresses, tags and where they came from), their conversations and the AI's work on
 * them in the inbox, the emails that went to them, what the AI remembers and what it suggested
 * about them. The person's screen, their copy and the forget's proof all read this, so a number
 * reads the same on each, and what a forget erases is what was counted.
 */

import { kindSuggestions } from './data/kinds.ts';
import type { Person } from './data/people.ts';
import { type Holds, memories } from './data/privacy.ts';
import { peopleNow } from './people-now.ts';
import type { Page } from './store.ts';

/**
 * A person as her list had them, being forgotten or not: a forget in its hold still knows who it is
 * about, so it can be kept.
 */
export const personEver = (page: Page, id: string | null): Person | undefined =>
  id === null
    ? undefined
    : peopleNow({
        imports: page.people.imports,
        stops: page.people.stops,
        answers: page.people.answers,
      }).find((p) => p.id === id);

/** Their conversations in the inbox: one for each line and address they wrote on. */
export const convsOf = (page: Page, name: string) =>
  page.inbox.convs.filter((c) => c.with === name);

/** What the AI remembers about them, and what it suggested about them: until a forget erases it. */
const memoriesOf = (page: Page, id: string) =>
  memories.filter((m) => m.personId === id && !page.privacy.erased.includes(m.id));
const suggestionsOf = (page: Page, id: string) =>
  kindSuggestions.filter((s) => s.person === id && !page.privacy.erased.includes(s.id));

/** Everything Reach holds about them, part by part. */
export function holdsOf(page: Page, p: Person): Holds {
  const convs = convsOf(page, p.name);
  const ids = new Set(convs.map((c) => c.id));
  const ai = page.inbox.ai;
  const onTheirs = (x: { conv: string }) => ids.has(x.conv);
  return {
    addresses: [p.email, p.phone].filter(Boolean).length,
    tags: p.tags.length,
    origin: 1,
    consent:
      Object.values(p.consent).filter((e) => e.state !== 'unknown').length +
      Object.keys(p.topics ?? {}).length,
    conversations: convs.length,
    messages: convs.reduce((n, c) => n + c.messages.length, 0),
    notes: convs.reduce((n, c) => n + c.notes.length, 0),
    sends: page.sent.reduce((n, s) => n + s.to.filter((x) => x === p.id).length, 0),
    memories: memoriesOf(page, p.id).length,
    ai:
      ai.decisions.filter(onTheirs).length +
      ai.drafts.filter(onTheirs).length +
      ai.fors.filter(onTheirs).length,
    suggestions: suggestionsOf(page, p.id).length,
  };
}

/** How many things a forget takes, all parts together: the log's one number. */
export const countOf = (h: Holds): number =>
  1 +
  h.addresses +
  h.tags +
  h.origin +
  h.consent +
  h.conversations +
  h.messages +
  h.notes +
  h.sends +
  h.memories +
  h.ai +
  h.suggestions;

/**
 * The forget has run: their conversations go, with the AI's work on them; what the AI remembers and
 * suggested about them; a kind a member picked for them; and the sends keep their totals with the
 * forget's anonymous ID where theirs was (BuffCore's one anonymous ID per request). Only the code in
 * `people.gone` still matches them, so a file brought in again never brings them back.
 */
export function eraseFrom(page: Page, p: Person, anonymous: string): Page {
  const gone = new Set(convsOf(page, p.name).map((c) => c.id));
  const keep = (x: { conv: string }) => !gone.has(x.conv);
  const ai = page.inbox.ai;
  const swap = (ids: readonly string[]) => ids.map((x) => (x === p.id ? anonymous : x));
  const { [p.id]: _picked, ...chosen } = page.kinds.chosen;
  return {
    ...page,
    inbox: {
      ...page.inbox,
      convs: page.inbox.convs.filter((c) => !gone.has(c.id)),
      ai: {
        ...ai,
        decisions: ai.decisions.filter(keep),
        drafts: ai.drafts.filter(keep),
        fors: ai.fors.filter(keep),
      },
    },
    kinds: {
      ...page.kinds,
      chosen,
      last: page.kinds.last?.id === p.id ? null : page.kinds.last,
    },
    sent: page.sent.map((s) => ({ ...s, to: swap(s.to), skipped: swap(s.skipped) })),
    privacy: {
      ...page.privacy,
      erased: [
        ...page.privacy.erased,
        ...memoriesOf(page, p.id).map((m) => m.id),
        ...suggestionsOf(page, p.id).map((s) => s.id),
      ],
    },
  };
}
