// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { SENDING_ZONE, windowOf } from './sending-window.ts';

// C-130: the sending pages count seven days in one named zone, today the last, so what a count calls a day and what
// the page calls one are the same, right across a change of clocks.
describe('the sending window', () => {
  const at = (iso: string) => windowOf(new Date(iso));

  it('is the zone’s own seven days, today the last, from local midnight', () => {
    expect(SENDING_ZONE).toBe('America/New_York');
    const w = at('2026-11-26T15:00:00Z');
    expect(w.from.toISOString()).toBe('2026-11-20T05:00:00.000Z');
    expect(w.to.toISOString()).toBe('2026-11-27T05:00:00.000Z');
    expect(w.days).toEqual([
      '2026-11-20',
      '2026-11-21',
      '2026-11-22',
      '2026-11-23',
      '2026-11-24',
      '2026-11-25',
      '2026-11-26',
    ]);
  });

  it('changes day at the zone’s midnight, not at UTC’s', () => {
    // 04:30 UTC is 11:30 pm on the 25th in New York; one hour later it is the 26th there.
    expect(at('2026-11-26T04:30:00Z').days.at(-1)).toBe('2026-11-25');
    expect(at('2026-11-26T05:30:00Z').days.at(-1)).toBe('2026-11-26');
  });

  it('keeps each day whole across the clocks going forward (23 hours) and back', () => {
    // Clocks went forward on 8 March 2026: the window starts in EST and ends in EDT.
    const spring = at('2026-03-10T12:00:00Z');
    expect(spring.days[0]).toBe('2026-03-04');
    expect(spring.from.toISOString()).toBe('2026-03-04T05:00:00.000Z');
    expect(spring.to.toISOString()).toBe('2026-03-11T04:00:00.000Z');
    // Back on 1 November 2026: it starts in EDT and ends in EST.
    const fall = at('2026-11-03T12:00:00Z');
    expect(fall.days[0]).toBe('2026-10-28');
    expect(fall.from.toISOString()).toBe('2026-10-28T04:00:00.000Z');
    expect(fall.to.toISOString()).toBe('2026-11-04T05:00:00.000Z');
  });

  it('counts any zone and any number of days', () => {
    const w = windowOf(new Date('2026-11-26T15:00:00Z'), 'Asia/Tokyo', 2);
    expect(w.days).toEqual(['2026-11-26', '2026-11-27']);
    expect(w.from.toISOString()).toBe('2026-11-25T15:00:00.000Z');
  });
});
