// @vitest-environment node
// Asking `contacts` who an update goes to (C-013), page by page, without a database: `contacts` is a stand-in that
// answers pages of made-up people. The audience is only ever asked for, never kept as a list.

import type { Ctx } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { want } from './flow-step.ts';
import { type AudiencePerson, countAudience, peekAudience, zonesOf } from './update-audience.ts';

vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));

const ctx = {} as Ctx;
const person = (n: number, from: AudiencePerson['zone']['from'], zone: string): AudiencePerson => ({
  id: `p${n}`,
  name: `Person ${n}`,
  email: `p${n}@example.com`,
  consent: 'agreed',
  zone: { name: zone, from },
  heard: null,
});

/** `contacts.audience` for 250 people who agreed, a hundred a page, and 400 in all who fit the filter. */
function everyone() {
  const all = Array.from({ length: 250 }, (_, n) =>
    person(
      n,
      n % 3 === 0 ? 'file' : n % 3 === 1 ? 'area-code' : 'business',
      n % 2 ? 'Europe/London' : 'Asia/Tokyo',
    ),
  );
  vi.mocked(want).mockImplementation(async (_ctx, _key, input) => {
    const query = (input as { query: { topic?: string; limit: number; cursor?: string } }).query;
    if (!query.topic) return { done: { items: [], nextCursor: null, total: 400 } as never };
    const from = query.cursor ? Number(query.cursor) : 0;
    const items = all.slice(from, from + query.limit);
    const next = from + query.limit;
    return {
      done: {
        items,
        nextCursor: next < all.length ? String(next) : null,
        total: all.length,
      } as never,
    };
  });
}

describe('asking contacts who an update goes to', () => {
  beforeEach(() => {
    vi.mocked(want).mockReset();
  });

  it('pages through everyone who agreed, and counts how many fit the filter in all', async () => {
    everyone();
    const counted = await countAudience(ctx, { tag: 'beta user' }, 'updates');
    expect(counted.total).toBe(400);
    expect(counted.agreed).toBe(250);
    expect(counted.people).toHaveLength(250);
    // 84 from the file (0, 3, 6 ...), 83 from area codes, 83 from the business's own.
    expect(counted.zones).toEqual({ file: 84, area: 83, business: 83 });
    expect(counted.zoneNames).toEqual(['Asia/Tokyo', 'Europe/London']);
    // The first page, then the cursor of each page after it.
    const queries = vi.mocked(want).mock.calls.map((call) => (call[2] as { query: object }).query);
    expect(queries).toEqual([
      { tag: 'beta user', limit: 1 },
      { tag: 'beta user', topic: 'updates', limit: 100 },
      { tag: 'beta user', topic: 'updates', limit: 100, cursor: '100' },
      { tag: 'beta user', topic: 'updates', limit: 100, cursor: '200' },
    ]);
  });

  it('asks for the first few by name with the topic, and for no tag when there is no filter', async () => {
    everyone();
    const peeked = await peekAudience(ctx, {}, 'updates', 3);
    expect(peeked.agreed).toBe(250);
    expect(peeked.people.map((one) => one.name)).toEqual(['Person 0', 'Person 1', 'Person 2']);
    expect(vi.mocked(want).mock.calls[0]?.[2]).toEqual({ query: { topic: 'updates', limit: 3 } });
  });

  it('counts nobody when contacts is not there', async () => {
    vi.mocked(want).mockResolvedValue({ missing: 'contacts' });
    expect(await countAudience(ctx, { tag: 'beta user' }, 'updates')).toEqual({
      total: 0,
      agreed: 0,
      zones: { file: 0, area: 0, business: 0 },
      zoneNames: [],
      people: [],
    });
    expect(await peekAudience(ctx, {}, 'updates', 3)).toEqual({ agreed: 0, people: [] });
  });

  it('groups people by where their time zone came from', () => {
    expect(
      zonesOf([
        person(1, 'file', 'Europe/London'),
        person(2, 'file', 'Asia/Tokyo'),
        person(3, 'business', 'UTC'),
      ]),
    ).toEqual({ file: 2, area: 0, business: 1 });
  });
});
