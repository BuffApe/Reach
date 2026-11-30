/**
 * The AI's part of the inbox slice (C-022): what it sorted, drafted and suggested, and what the
 * person did with each. It never sends by itself. Every kind is Suggest until the dial (C-075):
 * "Use this draft" puts it in her reply, and only the composer's Send, hers, sends it. Pure like
 * the rest.
 */
import type { DialRec } from './data/ai-dial.ts';
import type { Mate } from './data/inbox.ts';
import type { AiDecision, AiDraft, AiFor } from './data/inbox-ai.ts';
import { act } from './inbox-acts.ts';
import { many } from './inbox-many.ts';
import { meOf } from './inbox-model.ts';
import type { Inbox } from './inbox-store.ts';
import { replyDraft } from './write-store.ts';

/** On; off until she teaches it her business; a draft on its way; a draft that failed. */
export type AiStatus = 'on' | 'off' | 'drafting' | 'failed';

export interface InboxAi {
  status: AiStatus;
  decisions: readonly AiDecision[];
  drafts: readonly AiDraft[];
  fors: readonly AiFor[];
  /** The conversation whose sort shows its why and its cost. */
  why: string | null;
  /** Drafts sent, edited into her own reply or put away, by id, and not-sure cards closed, by conversation. */
  done: readonly string[];
  /** Drafts in her reply by "Use this draft", by id: the card says so, with Undo. */
  used: readonly string[];
  /** Answers kept for next time, by draft id (the brain's approved answers, C-030). */
  remembered: readonly string[];
  /** Suggestions she answered, yes or no, and sorts she overruled, by id. */
  answered: readonly string[];
  /**
   * The owner switched it off (C-032): who, and when. Nothing new is sorted, drafted or asked;
   * what it already did stays, its waiting drafts included. Left out, the switch is on.
   */
  off?: { by: Mate; at: string };
  /** How much it may do with each kind of mail (C-075, `knowledge.dial.get`); left out, the cautious start. */
  dials?: readonly DialRec[];
}

/** Nothing sorted or drafted: what every inbox state before C-022 has, so it shows nothing. */
export const noAi: InboxAi = {
  status: 'on',
  decisions: [],
  drafts: [],
  fors: [],
  why: null,
  done: [],
  used: [],
  remembered: [],
  answered: [],
};

export type AiAction =
  | { type: 'inbox-ai-status'; status: AiStatus }
  | { type: 'inbox-ai-why'; id: string | null }
  | { type: 'inbox-ai-use'; id: string }
  | { type: 'inbox-ai-unuse'; id: string }
  | { type: 'inbox-ai-edit'; id: string }
  | { type: 'inbox-ai-dismiss'; id: string }
  | { type: 'inbox-ai-write'; conv: string }
  | { type: 'inbox-ai-remember'; id: string }
  | { type: 'inbox-ai-for'; id: string; yes: boolean }
  | { type: 'inbox-ai-kind'; id: string; conv: string; yes: boolean }
  | { type: 'inbox-ai-unfile'; conv: string };

const add = (list: readonly string[], id: string) => (list.includes(id) ? list : [...list, id]);
const without = (list: readonly string[], id: string) => list.filter((x) => x !== id);
const withAi = (b: Inbox, ai: Partial<InboxAi>): Inbox => ({ ...b, ai: { ...b.ai, ...ai } });

/** The draft's words in her reply, saved as her draft: nothing is sent. */
const inReply = (b: Inbox, d: AiDraft): Inbox => ({
  ...b,
  mode: 'reply',
  draft: d.body,
  sent: false,
  drafts: replyDraft({ ...b, mode: 'reply' }, d.body, 'phone'),
});

/** Who it is for, answered: Yes holds it or hands it on; either way it stops asking. */
function forAnswered(b: Inbox, f: AiFor, yes: boolean): Inbox {
  const me = meOf(b.as);
  const asked = {
    ...b,
    convs: b.convs.map((c) => (c.id === f.conv ? { ...c, suggestedFor: undefined } : c)),
  };
  const after =
    !yes || me === null
      ? asked
      : f.mate === me
        ? act(asked, f.conv, { kind: 'hold' })
        : many(asked, [f.conv], { kind: 'hand' });
  return withAi(after, { answered: add(b.ai.answered, f.id) });
}

export function reduceAi(b: Inbox, a: AiAction): Inbox {
  const draft = 'id' in a ? b.ai.drafts.find((d) => d.id === a.id) : undefined;
  switch (a.type) {
    case 'inbox-ai-status':
      return withAi(b, { status: a.status });
    case 'inbox-ai-why':
      return withAi(b, { why: b.ai.why === a.id ? null : a.id });
    case 'inbox-ai-use':
      return draft ? withAi(inReply(b, draft), { used: add(b.ai.used, draft.id) }) : b;
    case 'inbox-ai-unuse':
      return withAi({ ...b, draft: '' }, { used: without(b.ai.used, a.id) });
    case 'inbox-ai-edit':
      // Edit first: the words are hers now, in her reply, and the card goes.
      return draft ? withAi(inReply(b, draft), { done: add(b.ai.done, draft.id) }) : b;
    case 'inbox-ai-dismiss':
      return withAi(b, { done: add(b.ai.done, a.id) });
    case 'inbox-ai-write':
      return withAi({ ...b, mode: 'reply', sent: false }, { done: add(b.ai.done, a.conv) });
    case 'inbox-ai-remember':
      return withAi(b, { remembered: add(b.ai.remembered, a.id) });
    case 'inbox-ai-for': {
      const f = b.ai.fors.find((x) => x.id === a.id);
      return f ? forAnswered(b, f, a.yes) : b;
    }
    case 'inbox-ai-kind': {
      // A No clears the kind it guessed from the thread too: it stops saying it.
      const d = b.ai.decisions.find((x) => x.conv === a.conv);
      const answered = add(b.ai.answered, a.id);
      return withAi(b, { answered: !a.yes && d ? add(answered, d.id) : answered });
    }
    case 'inbox-ai-unfile': {
      const d = b.ai.decisions.find((x) => x.conv === a.conv);
      const convs = b.convs.map((c) => (c.id === a.conv ? { ...c, state: 'open' as const } : c));
      return withAi({ ...b, convs }, { answered: d ? add(b.ai.answered, d.id) : b.ai.answered });
    }
  }
}
