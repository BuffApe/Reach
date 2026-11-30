/**
 * What the AI's record says in words (C-032), from what `conversations` lists: the week's head (its
 * cost to four decimals, what it did, what left the balance), each row by day with what it did, what
 * it went on and what became of it, and who switched the AI off and when. Costs, days and times go
 * through `Intl` in the device's own zone; every word is in the catalog.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import { hueOf } from '../../../../design/components/Face.tsx';
import type { listRecord } from '../../../../packages/conversations/src/ai-record-contract.ts';
import type { AiRecordViewProps, RecordDay, RecordRow } from './AiRecordView.tsx';
import type { Member } from './inbox-data.ts';
import { fourOf } from './rate.ts';

export { fourOf } from './rate.ts';

export type Listed = RouteOutput<typeof listRecord>;
type Row = Listed['items'][number];

/** The record shows this many rows at first; Show more adds the same again. */
export { RECORD_PAGE } from '../../../../packages/conversations/src/ai-record-contract.ts';

/** Monday at midnight in the device's zone: where her week starts, as a moment. */
export function weekStart(now: number): string {
  const day = new Date(now);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day.toISOString();
}

const centsOf = (locale: string, cents: number): string =>
  new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(cents / 100);

/** "8:41 AM". */
export const timeOf = (locale: string, at: string): string =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(Date.parse(at));

const dayKey = (ms: number) => new Date(ms).toLocaleDateString('en-CA');

/** "Today", "Yesterday", or "Wednesday, Nov 18". */
function dayLabel(t: T, locale: string, at: string, now: number): string {
  const ms = Date.parse(at);
  if (dayKey(ms) === dayKey(now)) return t('app.aiRecord.today');
  if (dayKey(ms) === dayKey(now - 86_400_000)) return t('app.aiRecord.yesterday');
  return new Intl.DateTimeFormat(locale, {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  }).format(ms);
}

/** What it did, in her words; the name is the row's own, beside its face. */
function whatOf(t: T, r: Row): string {
  if (r.purpose === 'write') {
    if (r.result === 'failed') return t('app.aiRecord.did.failed');
    return t(r.followUp ? 'app.aiRecord.did.followUp' : 'app.aiRecord.did.draft');
  }
  if (r.result === 'unsure') return t('app.aiRecord.did.unsure');
  // A flag (the law, a child) is what governs the mail, so it is what the row says (C-075).
  if (r.flag) return t('app.aiRecord.did.flag', { flag: r.flag });
  const kind = String(r.kind);
  if (r.result === 'filed' || r.result === 'put-back') return t('app.aiRecord.did.filed', { kind });
  return t('app.aiRecord.did.sort', { kind: kind.replace('-', '_') });
}

/** What it went on: its reason, where a draft's words came from, or why a draft is not a draft. */
function usedOf(t: T, r: Row): string {
  if (r.used) return r.used;
  if (r.purpose === 'decide') return t('app.aiRecord.used.mail');
  return t(r.costMicros === 0 ? 'app.aiRecord.used.missing' : 'app.aiRecord.used.thrown');
}

/** The rows by day, newest first, each as the view shows it. */
export function daysOf(
  t: T,
  locale: string,
  items: readonly Row[],
  members: readonly Member[],
  me: Member,
  now: number,
): RecordDay[] {
  const first = (id: string | null) =>
    members.find((m) => m.id === id)?.first ?? t('app.team.someone');
  const today = dayKey(now);
  const days: RecordDay[] = [];
  for (const r of items) {
    // Who it is on: the member who sent it, or whose turn the mail is (`you` when it is hers or nobody's).
    const name = r.sentBy
      ? first(r.sentBy)
      : r.holder && r.holder !== me.id
        ? first(r.holder)
        : 'you';
    const row: RecordRow = {
      id: r.id,
      name: r.name,
      hue: hueOf(r.name),
      what: whatOf(t, r),
      used: usedOf(t, r),
      cost: r.costMicros === 0 ? t('app.aiRecord.free') : fourOf(locale, r.costMicros),
      time: timeOf(locale, r.at),
      result: r.result,
      resultLabel: t(`app.aiRecord.status.${r.result}`, { name }),
      // A mail it filed, still filed, from today: it can be put back.
      undo: r.result === 'filed' && dayKey(Date.parse(r.at)) === today && Boolean(r.conversationId),
      conv: r.conversationId ?? undefined,
    };
    const id = dayKey(Date.parse(r.at));
    const last = days.at(-1);
    if (last?.id === id) (last.rows as RecordRow[]).push(row);
    else days.push({ id, label: dayLabel(t, locale, r.at, now), rows: [row] });
  }
  return days;
}

/** The week's head: the cost, what it did, and what left her balance; none until it has done something. */
export function weekOf(t: T, locale: string, w: Listed['week']): AiRecordViewProps['week'] {
  if (w.sorted + w.drafts === 0) return undefined;
  return {
    cost: fourOf(locale, w.costMicros),
    line: t('app.aiRecord.week.line', { sorted: w.sorted, drafts: w.drafts, sent: w.sent }),
    drawn:
      w.drawnCents > 0
        ? t('app.aiRecord.week.drawn', { amount: centsOf(locale, w.drawnCents) })
        : t('app.aiRecord.week.none'),
  };
}

/** Who switched the AI off and when ("8:20 AM"), by first name. */
export function offOf(
  t: T,
  locale: string,
  off: Listed['off'],
  members: readonly Member[],
): { name: string; time: string } | undefined {
  if (!off) return undefined;
  const who = members.find((m) => m.id === off.by)?.first ?? t('app.team.someone');
  return { name: who, time: timeOf(locale, off.at) };
}
