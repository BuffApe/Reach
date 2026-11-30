/**
 * What the AI says on a thread and on a row (C-022), from the inbox slice: its sort with how sure,
 * why and its cost; who the mail is for; a kind for someone New; what it filed; and its draft, as
 * its kind's dial says (C-075): none on Off, "Send to Tomas" on Ask first. A draft leaves only by a
 * person's tap; a kind is set only by her Yes. Switched off by the owner (C-032), what it did stays
 * and the thread says who switched it off; only "off until it knows your business" hides it all.
 */
import type { InboxRow } from '../apps/app/src/screens/inbox-types.ts';
import type { AiSure, ThreadAiProps } from '../apps/app/src/screens/thread-ai-types.ts';
import type { DialSetting } from '../design/components/Dial.tsx';
import { type Conversation, mates } from './data/inbox.ts';
import { type AiDecision, type AiDraft, FILED, SURE } from './data/inbox-ai.ts';
import { kindSuggestions } from './data/kinds.ts';
import { workspace } from './data/maya.ts';
import { byName } from './data/roster.ts';
import { dialsOf, kindOfMail, settingOf } from './dial-store.ts';
import { meOf, reminderDue } from './inbox-model.ts';
import type { Inbox } from './inbox-store.ts';
import { kindWord } from './kind-props.ts';
import type { Common, Dispatch } from './screen-common.ts';

/** How sure, as the card and the line say it. */
export const sureOf = (n: number): AiSure => (n >= 0.85 ? 'high' : n >= SURE ? 'medium' : 'low');

/** What it decided about this mail, while it is on and she hasn't overruled it. */
export function decisionOf(b: Inbox, id: string): AiDecision | undefined {
  if (b.ai.status === 'off') return undefined;
  return b.ai.decisions.find((d) => d.conv === id && !b.ai.answered.includes(d.id));
}

/** Her reply holds a draft's words: it went, by her Send. */
export const wentOut = (x: Conversation, d: AiDraft): boolean =>
  x.messages.some((m) => m.from !== 'them' && m.body.startsWith(d.body));

/** A row's AI words, for its lead: "For you?", the kind, not sure, or filed by the AI. */
export function rowSortOf(b: Inbox, x: Conversation): InboxRow['sort'] {
  const d = decisionOf(b, x.id);
  const me = meOf(b.as);
  const forYou = me !== null && x.holder === null && x.suggestedFor === me;
  if (!d && !forYou) return undefined;
  return {
    kind: d?.chosen ?? '',
    filed: d ? FILED.includes(d.chosen) : false,
    unsure: d ? d.confidence < SURE : false,
    forYou,
  };
}

/**
 * The draft for this thread, until it is sent or put away: a follow-up only once it is due, and
 * none while its kind's dial is Off (C-075).
 */
function draftFor(b: Inbox, x: Conversation, setting: DialSetting = 'suggest') {
  if (setting === 'off') return undefined;
  return b.ai.drafts.find(
    (d) =>
      d.conv === x.id &&
      !b.ai.done.includes(d.id) &&
      !wentOut(x, d) &&
      (!d.followUp || reminderDue(x, b.now)),
  );
}

/** A teammate answered after the draft was written: who, and how long ago, in her language. */
function answeredBy(b: Inbox, x: Conversation, draft: AiDraft, c: Common) {
  const me = meOf(b.as);
  const m = [...x.messages]
    .reverse()
    .find((y) => y.from !== 'them' && y.from !== me && y.at > draft.at);
  if (!m || m.from === 'them') return undefined;
  const minutes = Math.max(1, Math.round((Date.parse(b.now) - Date.parse(m.at)) / 60_000));
  const when = new Intl.RelativeTimeFormat(c.locale, { numeric: 'auto' }).format(
    -minutes,
    'minute',
  );
  return { name: mates[m.from].first, when };
}

/** Kinds whose card has a caption of its own: why angry and money mail wait for her Send. */
const SAYS = ['angry', 'billing'];

function draftOf(
  b: Inbox,
  x: Conversation,
  c: Common,
  d: AiDecision | undefined,
  setting: DialSetting,
): ThreadAiProps['draft'] {
  const draft = draftFor(b, x, setting);
  const to = x.with.split(' ')[0] ?? x.with;
  if (draft) {
    const used = b.ai.used.includes(draft.id) ? 'used' : 'ready';
    const answered = answeredBy(b, x, draft, c);
    // A teammate holds it and nobody answered yet: who has it, quietly, and no draft for her to use.
    const me = meOf(b.as);
    const held =
      !answered && used === 'ready' && !draft.followUp && x.holder && x.holder !== me
        ? mates[x.holder].first
        : undefined;
    return {
      state: answered ? 'answered' : held ? 'held' : b.ai.status === 'drafting' ? 'drafting' : used,
      body: draft.body,
      sure: sureOf(draft.confidence),
      why: draft.why,
      to,
      kind: d && SAYS.includes(d.chosen) ? d.chosen : undefined,
      answered,
      ...(held ? { holder: held } : {}),
      followUp: Boolean(draft.followUp),
      remembered: b.ai.remembered.includes(draft.id),
      ...(setting === 'ask' && !held ? { ask: true } : {}),
    };
  }
  // Not sure what it is: it says so, and leaves the mail to her, until she writes or closes it.
  if (d && d.confidence < SURE && !FILED.includes(d.chosen) && !b.ai.done.includes(x.id)) {
    return {
      state: 'unsure',
      sure: 'low',
      to,
      followUp: false,
      remembered: false,
    };
  }
  return undefined;
}

/** Her reply went from a draft it wrote. */
function sentOf(b: Inbox, x: Conversation): ThreadAiProps['sent'] {
  const went = b.ai.drafts.find((d) => d.conv === x.id && !d.followUp && wentOut(x, d));
  return went ? { remembered: b.ai.remembered.includes(went.id) } : undefined;
}

/** A kind for someone still New, from the AI's suggestions (C-115), until she answers. */
function kindOf(b: Inbox, x: Conversation, c: Common) {
  const person = byName(x.with);
  const s = person && kindSuggestions.find((k) => k.person === person.id);
  if (!person || !s || c.kindOf(x.with) !== 'new' || b.ai.answered.includes(s.id)) return undefined;
  return { person: person.id, s };
}

/** What the AI's work on this mail cost from her balance, rounded up to a cent. */
function costOf(b: Inbox, x: Conversation, d: AiDecision, c: Common) {
  const draft = b.ai.drafts.find((y) => y.conv === x.id);
  const cents = d.cost + (draft?.cost ?? 0);
  return { cost: c.money(Math.max(1, Math.ceil(cents))), drafted: Boolean(draft) };
}

/**
 * What the AI's rules say about this mail: the owner's switch (C-032), and its kind's dial, a flag
 * (the law, a child) taking a locked one (C-075). Filed mail has no reply, so no dial to show.
 */
function rulesOf(b: Inbox, d: AiDecision | undefined, c: Common) {
  const off = b.ai.off;
  const kind = d && !FILED.includes(d.chosen) ? kindOfMail(d.chosen, d.flags) : undefined;
  const setting = kind ? settingOf(dialsOf(b), kind) : 'suggest';
  const time = (iso: string) =>
    new Intl.DateTimeFormat(c.locale, { timeStyle: 'short', timeZone: workspace.timeZone }).format(
      new Date(iso),
    );
  return {
    kind,
    setting,
    dial: kind
      ? {
          label: c.t(`app.aiDial.kind.${kind}`),
          setting: c.t(`design.dial.${setting}`),
          off: setting === 'off',
          ask: setting === 'ask',
        }
      : undefined,
    switchedOff: off ? { name: mates[off.by].first, time: time(off.at) } : undefined,
  };
}

/** The AI on the open thread, with its actions; none for a watcher, who only reads and notes. */
export function threadAiOf(
  b: Inbox,
  x: Conversation,
  c: Common,
  dispatch: Dispatch,
): ThreadAiProps | undefined {
  const me = meOf(b.as);
  if (me === null) return undefined;
  const on = b.ai.status !== 'off';
  const d = decisionOf(b, x.id);
  const rules = rulesOf(b, d, c);
  const draft = on ? draftFor(b, x, rules.setting) : undefined;
  const f =
    on && !x.holder
      ? b.ai.fors.find((y) => y.conv === x.id && !b.ai.answered.includes(y.id))
      : undefined;
  const kind = on ? kindOf(b, x, c) : undefined;
  const id = draft?.id ?? '';
  const first = x.with.split(' ')[0] ?? x.with;
  return {
    // Switched off, nothing new comes: no draft on its way, and no Try again.
    status: rules.switchedOff && b.ai.status !== 'off' ? 'on' : b.ai.status,
    switchedOff: rules.switchedOff,
    // Asking a kind says the sort's guess as a question, so the sort line waits for her answer.
    sort:
      d && !kind
        ? {
            kind: d.chosen,
            sure: sureOf(d.confidence),
            why: d.why,
            open: b.ai.why === x.id,
            filed: FILED.includes(d.chosen),
            ...costOf(b, x, d, c),
            ...(rules.dial ? { dial: rules.dial } : {}),
          }
        : undefined,
    forMate: f ? { name: mates[f.mate].first, me: f.mate === me, why: f.why } : undefined,
    kind: kind
      ? {
          name: first,
          kind: kindWord(c, kind.s.kind),
          sure: sureOf(d?.confidence ?? 0),
          why: kind.s.why,
        }
      : undefined,
    draft: on ? draftOf(b, x, c, d, rules.setting) : undefined,
    sent: on ? sentOf(b, x) : undefined,
    onWhy: () => dispatch({ type: 'inbox-ai-why', id: x.id }),
    onUse: () => dispatch({ type: 'inbox-ai-use', id }),
    onSend: () => {
      dispatch({ type: 'inbox-ai-use', id });
      dispatch({ type: 'inbox-send' });
    },
    onDial: () => {
      dispatch({ type: 'go', screen: 'ai' });
      if (rules.kind) dispatch({ type: 'ai-dial-open', kind: rules.kind });
    },
    onUnuse: () => dispatch({ type: 'inbox-ai-unuse', id }),
    onEdit: () => dispatch({ type: 'inbox-ai-edit', id }),
    onDismiss: () => dispatch({ type: 'inbox-ai-dismiss', id: id || x.id }),
    onWrite: () => dispatch({ type: 'inbox-ai-write', conv: x.id }),
    onRemember: () => {
      const went = b.ai.drafts.find((y) => y.conv === x.id && wentOut(x, y));
      dispatch({ type: 'inbox-ai-remember', id: draft?.id ?? went?.id ?? '' });
    },
    onFor: (yes) => dispatch({ type: 'inbox-ai-for', id: f?.id ?? '', yes }),
    onKind: (yes) => {
      if (!kind) return;
      dispatch(
        yes
          ? { type: 'kinds-set', id: kind.person, kind: kind.s.kind }
          : { type: 'kinds-decline', id: kind.s.id },
      );
      dispatch({ type: 'inbox-ai-kind', id: kind.s.id, conv: x.id, yes });
    },
    onUnfile: () => dispatch({ type: 'inbox-ai-unfile', conv: x.id }),
    onTeach: c.go('knows'),
    onRetry: () => dispatch({ type: 'inbox-ai-status', status: 'on' }),
  };
}
