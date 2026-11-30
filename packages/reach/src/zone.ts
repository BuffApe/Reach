/**
 * The one zone every day and time on the console's money pages is in (C-129): Eastern Time. A period
 * counts its days in it, and the Balance and Money tabs name it. Reach's staff work from one place, so
 * one named zone is clearer than the reader's own.
 */
export const OPERATIONS_ZONE = 'America/New_York';

/** The periods staff can pick: this month, the last 7 days (today the seventh), and last month. */
export const PERIODS = ['month', 'week', 'last-month'] as const;
export type Period = (typeof PERIODS)[number];

/** What a moment reads as on the wall in a zone, as numbers. */
function wall(at: Date, zone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  }).formatToParts(at);
  const n = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return {
    y: n('year'),
    m: n('month'),
    d: n('day'),
    h: n('hour'),
    mi: n('minute'),
    s: n('second'),
  };
}

/** The moment a day begins in a zone. `m` and `d` may run over (month 0, day -5): the calendar carries. */
export function startOfDay(zone: string, y: number, m: number, d: number): Date {
  const want = Date.UTC(y, m - 1, d);
  let guess = want;
  // Two passes settle the zone's offset on that day, daylight saving included.
  for (let pass = 0; pass < 2; pass++) {
    const w = wall(new Date(guess), zone);
    guess += want - Date.UTC(w.y, w.m - 1, w.d, w.h, w.mi, w.s);
  }
  return new Date(guess);
}

/** A period as days in the zone: its first moment and its end (now, or the start of this month). */
export function periodRange(period: Period, now: Date, zone = OPERATIONS_ZONE) {
  const today = wall(now, zone);
  const from = {
    month: startOfDay(zone, today.y, today.m, 1),
    week: startOfDay(zone, today.y, today.m, today.d - 6),
    'last-month': startOfDay(zone, today.y, today.m - 1, 1),
  }[period];
  const to = period === 'last-month' ? startOfDay(zone, today.y, today.m, 1) : now;
  return { from: from.toISOString(), to: to.toISOString() };
}
