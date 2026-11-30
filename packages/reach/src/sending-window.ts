import { OPERATIONS_ZONE } from './zone.ts';

/** The one zone every day on the sending pages is in (named under their totals): Reach's own, the money page's too. */
export const SENDING_ZONE = OPERATIONS_ZONE;

/** How many days the sending pages look back, today included. */
export const SENDING_DAYS = 7;

const parts = (zone: string, at: Date) => {
  const read = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(at);
  const n = (type: string) => Number(read.find((one) => one.type === type)?.value);
  return {
    y: n('year'),
    m: n('month'),
    d: n('day'),
    h: n('hour'),
    min: n('minute'),
    s: n('second'),
  };
};

/** The zone's offset from UTC at an instant, in milliseconds. */
const offsetAt = (zone: string, at: Date) => {
  const p = parts(zone, at);
  return Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s) - at.getTime();
};

/** The instant a calendar day starts in the zone (its local midnight), right across a change of clocks. */
function startOfDay(zone: string, y: number, m: number, d: number): Date {
  const guess = Date.UTC(y, m - 1, d);
  const first = guess - offsetAt(zone, new Date(guess));
  return new Date(guess - offsetAt(zone, new Date(first)));
}

const iso = (y: number, m: number, d: number) =>
  new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);

/**
 * The last `days` days in the zone, today the last: the first moment counted, the moment after the last day, and each
 * day by its calendar date (`YYYY-MM-DD`), so what a count calls a day and what the page calls one are the same.
 */
export function windowOf(now: Date, zone = SENDING_ZONE, days = SENDING_DAYS) {
  const today = parts(zone, now);
  const first = startOfDay(zone, today.y, today.m, today.d - (days - 1));
  const after = startOfDay(zone, today.y, today.m, today.d + 1);
  const dates = Array.from({ length: days }, (_, i) =>
    iso(today.y, today.m, today.d - (days - 1) + i),
  );
  return { from: first, to: after, days: dates };
}
