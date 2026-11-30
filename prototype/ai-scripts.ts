/**
 * The AI's sort and drafts as named states (C-022), each played as real inbox actions from the
 * AI's morning: the same inbox with what it sorted and drafted, who it thinks each mail is for,
 * the mail it filed, a mail that tries to give it orders, and Ines's second email, which brings
 * her snoozed invoice back. `inbox-scripts.ts` merges these.
 */
import { aiDecisions, aiDrafts, aiFors } from './data/inbox-ai.ts';
import { aiThreads, devThread, inesAgain } from './data/inbox-ai-threads.ts';
import { kindSuggestions } from './data/kinds.ts';
import { C } from './inbox-ids.ts';
import type { InboxScript } from './inbox-scripts.ts';
import { type Inbox, type InboxAction, morning } from './inbox-store.ts';

export type AiState =
  | 'ai-sort-and-draft'
  | 'ai-sort-and-draft-list'
  | 'ai-sort-and-draft-for-me'
  | 'ai-sort-and-draft-why'
  | 'ai-sort-and-draft-for-maya'
  | 'ai-sort-and-draft-used'
  | 'ai-sort-and-draft-edit'
  | 'ai-sort-and-draft-sent'
  | 'ai-sort-and-draft-remembered'
  | 'ai-sort-and-draft-billing'
  | 'ai-sort-and-draft-unsure'
  | 'ai-sort-and-draft-angry'
  | 'ai-sort-and-draft-for-sam'
  | 'ai-sort-and-draft-sam-replied'
  | 'ai-sort-and-draft-instructions'
  | 'ai-sort-and-draft-kind'
  | 'ai-sort-and-draft-follow-up'
  | 'ai-sort-and-draft-filed'
  | 'ai-sort-and-draft-filed-open'
  | 'ai-sort-and-draft-spam'
  | 'ai-sort-and-draft-off'
  | 'ai-sort-and-draft-loading'
  | 'ai-sort-and-draft-offline'
  | 'ai-sort-and-draft-error';

/** The conversations only the AI's morning has. */
export const A = {
  ines: 'conversation-ines-invoice',
  rosa: 'conversation-rosa-schools',
  kofi: 'conversation-kofi-twice',
  dev: 'conversation-dev-tablet',
  payout: 'conversation-ledgerly-payout',
} as const;

/** Who the AI thinks each mail nobody holds is for. */
const guessed = new Map(aiFors.map((f) => [f.conv, f.mate]));

/** The morning, sorted and drafted: Ines wrote again, and the AI's new mail is in. */
export const aiMorning: Inbox = {
  ...morning,
  convs: [
    ...morning.convs.map((c) =>
      c.id === A.ines
        ? {
            ...c,
            messages: [...c.messages, inesAgain],
            state: 'open' as const,
            snoozedUntil: undefined,
            unread: true,
          }
        : c,
    ),
    ...aiThreads,
    devThread,
  ].map((c) => (guessed.has(c.id) && !c.holder ? { ...c, suggestedFor: guessed.get(c.id) } : c)),
  ai: { ...morning.ai, decisions: aiDecisions, drafts: aiDrafts, fors: aiFors },
};

/** A draft's id, by the conversation it answers. */
export const draftOn = (conv: string) => aiDrafts.find((d) => d.conv === conv)?.id ?? '';

const open = (id: string): InboxAction => ({ type: 'inbox-open', id });
const view = (v: 'for-me' | 'shared' | 'spam' | 'done'): InboxAction => ({
  type: 'inbox-view',
  view: v,
});
const status = (s: 'off' | 'drafting' | 'failed'): InboxAction => ({
  type: 'inbox-ai-status',
  status: s,
});

const LENA_KIND = kindSuggestions[0]?.id ?? '';
const tomas = [view('shared'), open(C.tomas)];
const kofi = [view('shared'), open(A.kofi)];
const lena = [view('for-me'), open(C.lena)];
const used: InboxAction[] = [...tomas, { type: 'inbox-ai-use', id: draftOn(C.tomas) }];
// Her own Send, from the composer, after "Use this draft".
const sent: InboxAction[] = [...used, { type: 'inbox-send' }];

const ai = (actions: InboxAction[], net?: 'offline'): InboxScript => ({ actions, ai: true, net });

export const aiScripts: Record<AiState, InboxScript> = {
  'ai-sort-and-draft': ai(tomas),
  'ai-sort-and-draft-list': ai([view('shared')]),
  'ai-sort-and-draft-for-me': ai([view('for-me')]),
  'ai-sort-and-draft-why': ai([...tomas, { type: 'inbox-ai-why', id: C.tomas }]),
  'ai-sort-and-draft-for-maya': ai([
    ...tomas,
    { type: 'inbox-ai-for', id: aiFors[0]?.id ?? '', yes: true },
    { type: 'inbox-toast-gone' },
  ]),
  'ai-sort-and-draft-used': ai(used),
  'ai-sort-and-draft-edit': ai([...tomas, { type: 'inbox-ai-edit', id: draftOn(C.tomas) }]),
  'ai-sort-and-draft-sent': ai(sent),
  'ai-sort-and-draft-remembered': ai([
    ...sent,
    { type: 'inbox-ai-remember', id: draftOn(C.tomas) },
  ]),
  'ai-sort-and-draft-billing': ai([view('for-me'), open(A.ines)]),
  'ai-sort-and-draft-unsure': ai([view('shared'), open(A.rosa)]),
  'ai-sort-and-draft-angry': ai(kofi),
  // "For Sam?" Yes: Kofi is Sam's now, and her bar says so, with Take it.
  'ai-sort-and-draft-for-sam': ai([
    ...kofi,
    { type: 'inbox-ai-for', id: aiFors[1]?.id ?? '', yes: true },
    { type: 'inbox-toast-gone' },
  ]),
  // Sam answers Kofi from his phone while she reads: he holds it now, and the draft says so.
  'ai-sort-and-draft-sam-replied': ai([
    ...kofi,
    { type: 'inbox-thread', id: A.kofi, act: { kind: 'mate-sends' } },
  ]),
  // Why is open from the start: it says the mail gave orders, and that they were read, not followed.
  'ai-sort-and-draft-instructions': ai([
    view('shared'),
    open(A.dev),
    { type: 'inbox-ai-why', id: A.dev },
  ]),
  // Monday the 17th: Lena is New, and the reminder isn't due yet, so only the kind is asked.
  'ai-sort-and-draft-kind': ai([{ type: 'inbox-clock', now: '2026-11-17T15:00:00Z' }, ...lena]),
  // On Monday she said No to the kind, so Lena is still New and the AI stopped saying Candidate;
  // this morning the reminder is due, and it wrote the nudge.
  'ai-sort-and-draft-follow-up': ai([
    { type: 'inbox-ai-kind', id: LENA_KIND, conv: C.lena, yes: false },
    ...lena,
  ]),
  'ai-sort-and-draft-filed': ai([view('done')]),
  'ai-sort-and-draft-filed-open': ai([view('done'), open(A.payout)]),
  'ai-sort-and-draft-spam': ai([view('spam')]),
  'ai-sort-and-draft-off': ai([status('off'), ...tomas]),
  'ai-sort-and-draft-loading': ai([status('drafting'), ...tomas]),
  // Offline: the draft still goes into her reply, and her Send waits until she is back.
  'ai-sort-and-draft-offline': ai([view('for-me'), open(A.ines)], 'offline'),
  'ai-sort-and-draft-error': ai([status('failed'), ...tomas]),
};
