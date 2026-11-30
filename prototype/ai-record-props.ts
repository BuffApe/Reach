/**
 * The AI's record as the screens say it (C-032): this morning's sorts and drafts read from the
 * inbox, the week before from the record, newest first, each about a conversation in her inbox and
 * with what became of it there. A draft waiting on a kind whose dial is Off isn't offered (C-075).
 * The week's totals are the same rows counted, so the head and the list never disagree.
 */
import type {
  AiRecordViewProps,
  RecordDay,
  RecordResult,
  RecordRow,
} from '../apps/app/src/screens/AiRecordView.tsx';
import type { AiPage } from './ai-page.ts';
import type { DialKind } from './data/ai-dial.ts';
import { type AiActionRec, WEEK_FROM } from './data/ai-record.ts';
import { type Mate, mates } from './data/inbox.ts';
import { FILED, SURE } from './data/inbox-ai.ts';
import { workspace } from './data/maya.ts';
import { hueFor } from './data/people.ts';
import { dialsOf, kindOfMail, settingOf } from './dial-store.ts';
import type { Inbox } from './inbox-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

/** This morning's rows add what only the inbox knows: not sure, changed, waiting, in her reply. */
export type Result = RecordResult;

/** One row of the record, before it is put into words. */
export interface Act extends Omit<AiActionRec, 'result' | 'subject'> {
  result: Result;
  followUp?: boolean;
  /** The inbox's conversation it was about. */
  conv: string;
  /** The dial that governs its mail: its kind's, or a flag's (C-075). */
  dial?: DialKind;
}

/** What became of a draft on its thread: sent, put away, in her reply, not offered, or waiting. */
function draftResult(b: Inbox, d: Inbox['ai']['drafts'][number], dial?: DialKind): Result {
  const x = b.convs.find((c) => c.id === d.conv);
  if (x?.messages.some((m) => m.from !== 'them' && m.body.startsWith(d.body))) return 'sent';
  if (b.ai.done.includes(d.id)) return 'put-away';
  if (b.ai.used.includes(d.id)) return 'in-reply';
  return dial && settingOf(dialsOf(b), dial) === 'off' ? 'not-offered' : 'waiting';
}

/** This morning's sorts and drafts, as the inbox has them now. */
export function todayActs(b: Inbox): Act[] {
  const conv = (id: string) => b.convs.find((c) => c.id === id);
  const dialOf = (id: string) => {
    const d = b.ai.decisions.find((x) => x.conv === id);
    return d ? kindOfMail(d.chosen, d.flags) : undefined;
  };
  const sorts: Act[] = b.ai.decisions.map((d) => {
    const answered = b.ai.answered.includes(d.id);
    const filed = FILED.includes(d.chosen);
    const result: Result = filed
      ? answered
        ? 'put-back'
        : 'filed'
      : answered
        ? 'changed'
        : d.confidence < SURE
          ? 'unsure'
          : 'sorted';
    return {
      id: d.id,
      purpose: 'decide',
      conv: d.conv,
      with: conv(d.conv)?.with ?? '',
      chosen: d.chosen,
      flags: d.flags,
      // Not sure, or overruled, its kind's dial didn't govern it.
      dial: result === 'unsure' || result === 'changed' ? undefined : kindOfMail(d.chosen, d.flags),
      used: d.why,
      result,
      cost: d.cost,
      at: d.at,
    };
  });
  const drafts: Act[] = b.ai.drafts.map((d) => {
    const x = conv(d.conv);
    const dial = dialOf(d.conv);
    const result = draftResult(b, d, dial);
    const sent = x?.messages.find((m) => m.from !== 'them' && m.body.startsWith(d.body));
    return {
      id: d.id,
      purpose: 'write',
      conv: d.conv,
      with: x?.with ?? '',
      dial,
      used: d.why,
      result,
      by: sent && sent.from !== 'them' ? (sent.from as Mate) : undefined,
      followUp: d.followUp,
      cost: d.cost,
      at: d.at,
    };
  });
  return [...sorts, ...drafts];
}

/** The week before, from the record: a draft takes its mail's dial from the sort beside it. */
function earlierActs(ai: AiPage): Act[] {
  const sorts = new Map(
    ai.earlier.flatMap((r) => (r.chosen ? [[r.subject, kindOfMail(r.chosen, r.flags)]] : [])),
  );
  return ai.earlier.map(({ subject, ...r }) => ({ ...r, conv: subject, dial: sorts.get(subject) }));
}

/** Every row, newest first; a draft above the sort of the same mail. */
export function actsOf(b: Inbox, ai: AiPage): Act[] {
  // At the same minute, one mail's rows stay together, the draft above its sort.
  const rank = (a: Act) => `${a.conv}:${a.purpose === 'write' ? 0 : 1}`;
  return [...todayActs(b), ...earlierActs(ai)].sort((x, y) =>
    x.at === y.at ? rank(x).localeCompare(rank(y)) : x.at < y.at ? 1 : -1,
  );
}

/** This week's rows: since Monday, in her time zone. */
export const weekOf = (acts: readonly Act[]): Act[] => acts.filter((a) => a.at >= WEEK_FROM);

const sum = (acts: readonly Act[]) => acts.reduce((n, a) => n + a.cost, 0);
/** Whole cents in a sum of fractions, without the float's crumbs. */
const whole = (cents: number) => Math.floor(Math.round(cents * 1e6) / 1e6);

/**
 * The week counted: sorted, drafts written, sent by the team, the cents with the fractions, and
 * the whole cents that left her balance this week (one each time the running total reached a cent).
 */
export function weekCounts(acts: readonly Act[]) {
  const week = weekOf(acts);
  const before = sum(acts.filter((a) => a.at < WEEK_FROM));
  const cents = sum(week);
  return {
    sorted: week.filter((a) => a.purpose === 'decide').length,
    drafts: week.filter((a) => a.purpose === 'write' && a.result !== 'failed').length,
    sent: week.filter((a) => a.result === 'sent').length,
    cents,
    drawn: whole(before + cents) - whole(before),
  };
}

/** A cost with four decimals, so $0.0040 and $0.0002 line up: through `Intl`. */
export const fourOf = (cents: number, locale: string): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(cents / 100);

/** What it did, in her words; the name is the row's own, beside its face. */
function whatOf(a: Act, c: Common): string {
  if (a.purpose === 'write') {
    if (a.result === 'failed') return c.t('app.aiRecord.did.failed');
    return c.t(a.followUp ? 'app.aiRecord.did.followUp' : 'app.aiRecord.did.draft');
  }
  const kind = a.chosen ?? 'support';
  if (FILED.includes(kind)) return c.t('app.aiRecord.did.filed', { kind });
  if (a.result === 'unsure') return c.t('app.aiRecord.did.unsure');
  // A flag (the law, a child) is what governs the mail, so it is what the row says.
  if (a.dial === 'legal' || a.dial === 'minor')
    return c.t('app.aiRecord.did.flag', { flag: a.dial });
  // The dial's own name for it, so the record and the dial say one thing.
  return c.t('app.aiRecord.did.sort', { kind: kind.replace('-', '_') });
}

const tz = workspace.timeZone;
const dayKey = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'short' }).format(new Date(iso));

/** "8:41 AM", in her time zone. */
export const timeOf = (iso: string, c: Common): string =>
  new Intl.DateTimeFormat(c.locale, { timeStyle: 'short', timeZone: tz }).format(new Date(iso));

/** "Today", "Yesterday", or "Wednesday, Nov 18". */
function dayLabel(iso: string, now: string, c: Common): string {
  if (dayKey(iso) === dayKey(now)) return c.t('app.aiRecord.today');
  const before = new Date(new Date(now).getTime() - 86_400_000).toISOString();
  if (dayKey(iso) === dayKey(before)) return c.t('app.aiRecord.yesterday');
  return new Intl.DateTimeFormat(c.locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
    timeZone: tz,
  }).format(new Date(iso));
}

/** Whose turn it is on a mail that waits: `you`, or the teammate who holds it, by first name. */
function whoseOf(b: Inbox, a: Act, me: Mate): string {
  const holder = b.convs.find((x) => x.id === a.conv)?.holder;
  return holder && holder !== me ? mates[holder].first : 'you';
}

function rowOf(b: Inbox, a: Act, me: Mate, c: Common): RecordRow {
  const name = a.by ? mates[a.by].first : whoseOf(b, a, me);
  const open = b.convs.some((x) => x.id === a.conv);
  return {
    id: a.id,
    name: a.with,
    hue: hueFor(a.with),
    what: whatOf(a, c),
    used: a.used,
    cost: a.cost === 0 ? c.t('app.aiRecord.free') : fourOf(a.cost, c.locale),
    time: timeOf(a.at, c),
    result: a.result,
    resultLabel: c.t(`app.aiRecord.status.${a.result}`, { name }),
    undo: a.result === 'filed',
    conv: open ? a.conv : undefined,
  };
}

/** The rows shown, by day, newest first. */
export function daysOf(b: Inbox, acts: readonly Act[], me: Mate, c: Common): RecordDay[] {
  const days: RecordDay[] = [];
  for (const a of acts) {
    const id = dayKey(a.at);
    const last = days.at(-1);
    if (last?.id === id) (last.rows as RecordRow[]).push(rowOf(b, a, me, c));
    else days.push({ id, label: dayLabel(a.at, b.now, c), rows: [rowOf(b, a, me, c)] });
  }
  return days;
}

/** The week's head: the cost, what it did, and what left her balance. */
function weekOfPage(acts: readonly Act[], c: Common): AiRecordViewProps['week'] {
  const w = weekCounts(acts);
  if (w.sorted + w.drafts === 0) return undefined;
  return {
    cost: fourOf(w.cents, c.locale),
    line: c.t('app.aiRecord.week.line', w),
    drawn:
      w.drawn > 0
        ? c.t('app.aiRecord.week.drawn', { amount: c.money(w.drawn) })
        : c.t('app.aiRecord.week.none'),
  };
}

/** The record's screen from the page, with its actions. */
export function recordPropsOf(page: Page, c: Common, dispatch: Dispatch): AiRecordViewProps {
  const b = page.inbox;
  const ai = page.ai;
  const owner = page.sendAs.viewer === 'owner';
  const acts = actsOf(b, ai);
  const toast = ai.toast?.kind === 'back' ? ai.toast : undefined;
  return {
    off: b.ai.off ? { name: mates[b.ai.off.by].first, time: timeOf(b.ai.off.at, c) } : undefined,
    owner,
    onOn: () => dispatch({ type: 'ai-back-on' }),
    backOn: ai.toast?.kind === 'on',
    onOff: () => dispatch({ type: 'ai-switch', on: false }),
    week: weekOfPage(acts, c),
    days: daysOf(b, acts.slice(0, ai.shown), owner ? 'maya' : 'sam', c),
    earlier: Math.max(0, acts.length - ai.shown),
    toast: toast ? { name: toast.name, conv: toast.conv } : undefined,
    load: c.load,
    offline: c.offline,
    onBack: c.go('ai'),
    onRetry: c.onRetry,
    onUndo: (id) => dispatch({ type: 'ai-put-back', id }),
    onEarlier: () => dispatch({ type: 'ai-earlier' }),
    onOpen: (conv) => dispatch({ type: 'inbox-open', id: conv }),
    onDismiss: () => dispatch({ type: 'ai-toast-gone' }),
  };
}
