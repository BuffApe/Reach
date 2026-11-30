/**
 * What the AI says on a thread (C-022), as the thread's view reads it: `get_ai` in the person's words.
 * The sort with how sure, why and what it cost (under a cent); who the mail
 * is for; a kind for someone still New, asked; its draft; and the sent line once her own Send went from
 * it. A teammate who answered first turns the draft into "Sam answered Kofi 1 minute ago".
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { getAi } from '../../../../packages/conversations/src/ai-contract.ts';
import type { getThread } from '../../../../packages/conversations/src/contract.ts';
import type { Member } from './inbox-data.ts';
import { agoOf } from './inbox-words.ts';
import type { ThreadAiProps } from './thread-ai-types.ts';

/** The caption of a card is its own only for the kinds that wait for her Send. */
const SAYS = ['angry', 'billing'];

/** What a sort and a draft cost, as the whole cent it is under ("$0.01"), in her language through `Intl`. */
export const centOf = (locale: string, micros: number): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(
    Math.max(1, Math.ceil(micros / 10_000)) / 100,
  );

/** What the person-facing parts of a thread's AI are made from. */
export interface AiFacts {
  ai: RouteOutput<typeof getAi>;
  locale: string;
  now: number;
  members: readonly Member[];
  me: Member;
  /** The first name of the person the mail is with. */
  first: string;
  replied: RouteOutput<typeof getThread>['replied'] | undefined;
  /** Who holds the mail, by member ID; none when nobody does. */
  holder?: string | null;
  /** Whether its "Why" is open. */
  open: boolean;
  /** What Reach suggests while the person is New, as a kind word. */
  asked: { kind: string; why: string } | null;
  /** Who a member is when the workspace does not name them ("Someone"). */
  someone: string;
  /** A dial's words (C-075): the kind's name ("Sales leads") and the setting's ("Ask first"). */
  dialWords: (kind: string, setting: string) => { label: string; setting: string };
}

export type AiShown = Pick<
  ThreadAiProps,
  'status' | 'sort' | 'forMate' | 'kind' | 'draft' | 'sent' | 'switchedOff'
>;

/** The owner switched the AI off (C-032): who, and when ("8:20 AM"), for the line the thread says. */
function switchedOffOf(f: AiFacts): AiShown['switchedOff'] {
  const off = f.ai.off;
  if (!off) return undefined;
  const time = new Intl.DateTimeFormat(f.locale, { timeStyle: 'short' }).format(Date.parse(off.at));
  return { name: f.members.find((m) => m.id === off.by)?.first ?? f.someone, time };
}

function forMateOf(f: AiFacts): AiShown['forMate'] {
  const asked = f.ai.forMate;
  const mate = asked && f.members.find((m) => m.id === asked.memberId);
  return asked && mate ? { name: mate.first, me: mate.id === f.me.id, why: asked.why } : undefined;
}

function draftOf(f: AiFacts): AiShown['draft'] {
  const { ai, first } = f;
  const d = ai.draft;
  if (!d || d.state === 'sent') {
    const drafting = ai.status === 'drafting';
    return drafting
      ? { state: 'drafting', sure: 'low', to: first, followUp: false, remembered: false }
      : undefined;
  }
  const mate = f.replied && f.members.find((m) => m.id === f.replied?.memberId);
  const answered =
    mate && f.replied && mate.id !== f.me.id && !d.followUp && d.state !== 'unsure'
      ? { name: mate.first, when: agoOf(f.locale, f.replied.at, f.now) }
      : undefined;
  // A teammate holds it and nobody has answered: who, quietly, and no draft for her to use.
  const holder = f.members.find((m) => m.id === f.holder);
  const held =
    !answered && holder && holder.id !== f.me.id && d.state === 'ready' && !d.followUp
      ? holder.first
      : undefined;
  const kind = ai.sort?.kind;
  return {
    state: answered ? 'answered' : held ? 'held' : d.state,
    body: d.state === 'unsure' ? undefined : d.body,
    sure: d.sure,
    why: d.why || undefined,
    to: first,
    kind: kind && SAYS.includes(kind) ? kind : undefined,
    answered,
    ...(held ? { holder: held } : {}),
    followUp: d.followUp,
    remembered: d.remembered,
    // Ask first (C-075): a finished reply, and her one tap sends it. Only a draft with words waits for it.
    ask:
      ai.sort?.dial.setting === 'ask' && d.state === 'ready' && !answered && !held
        ? true
        : undefined,
  };
}

/** The AI on a thread, without its taps: what it says and shows. */
export function aiShownOf(f: AiFacts): AiShown {
  const { ai } = f;
  const kind = f.asked
    ? { name: f.first, kind: f.asked.kind, sure: ai.sort?.sure ?? 'medium', why: f.asked.why }
    : undefined;
  const sent = ai.draft?.state === 'sent' && !ai.draft.followUp;
  return {
    status: ai.status,
    // Asking a kind says the sort's guess as a question, so the sort line waits for her answer.
    sort:
      ai.sort && !kind
        ? {
            kind: ai.sort.kind,
            sure: ai.sort.sure,
            why: ai.sort.why,
            open: f.open,
            filed: ai.sort.filed,
            cost: centOf(f.locale, ai.sort.costMicros),
            drafted: ai.sort.drafted,
            dial: {
              ...f.dialWords(ai.sort.dial.kind, ai.sort.dial.setting),
              off: ai.sort.dial.setting === 'off',
              ask: ai.sort.dial.setting === 'ask',
            },
          }
        : undefined,
    forMate: forMateOf(f),
    kind,
    draft: draftOf(f),
    sent: sent ? { remembered: Boolean(ai.draft?.remembered), offered: ai.remember } : undefined,
    switchedOff: switchedOffOf(f),
  };
}
