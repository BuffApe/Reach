import { describe, expect, it } from 'vitest';
import { addressDone } from '../../../../prototype/domain-store.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { homeDomain } from '../../../../prototype/more-screens.tsx';
import { seed, states } from '../../../../prototype/seeds.ts';
import type { Delivery } from '../../../../prototype/send-store.ts';
import { type Page, reduce } from '../../../../prototype/store.ts';

/** An update in these has left, or is leaving, for her people. */
const GONE: ReadonlySet<Delivery> = new Set<Delivery>(['sending', 'retrying', 'sent']);

/**
 * Q7 (C-011): until her own address is ready, mail goes only to her. Her people are the roster's,
 * and she is not one of them, so any send that went to a person went to someone else. On a server
 * that sends from its own address, hers never is: seeing that page ends the step (C-144).
 */
function onlyHer(page: Page, where: string) {
  if (addressDone(page.domain)) return;
  const reached = page.sent.filter((s) => s.went && s.to.length > 0).map((s) => s.id);
  expect(reached, `${where}: went to her people with her address ${page.domain.status}`).toEqual(
    [],
  );
  expect(GONE.has(page.send.delivery), `${where}: the update left with no address`).toBe(false);
}

describe('nothing goes to anyone but her until her address is ready (Q7, C-011)', () => {
  it('holds in every named state', () => {
    for (const s of states) onlyHer(seed(s.key), s.key);
  });

  for (const j of journeys) {
    it(`${j.key}: holds after every step`, () => {
      let page = seed(j.base);
      onlyHer(page, `${j.key} base`);
      j.steps.forEach((step, i) => {
        page = step.actions.reduce(reduce, page);
        onlyHer(page, `${j.key} step ${i + 1}`);
      });
    });
  }

  it('journey 2 starts with her address connected, so its sends and "from hello@" are true', () => {
    for (const key of ['section-more', 'update-card', 'update-sent', 'flows-few'] as const) {
      expect(seed(key).domain.status, key).toBe('ready');
    }
    // Journey 1 still shows the way there: the domain's own states and Home's next step.
    for (const key of [
      'imported-home',
      'domain-records',
      'domain-waiting',
      'lines-shared',
    ] as const) {
      expect(seed(key).domain.status, key).not.toBe('ready');
      expect(seed(key).sent, key).toEqual([]);
    }
  });
});

describe('mail from the server’s address (C-144)', () => {
  const play = (page: Page, ...actions: Parameters<typeof reduce>[1][]) =>
    actions.reduce(reduce, page);

  it('Home leads to that page until she has seen it, then moves on to the update', () => {
    const open = seed('domain-smtp');
    expect(homeDomain(open)).toBe('server');
    expect(addressDone(open.domain)).toBe(false);
    expect(play(open, { type: 'go', screen: 'home' }, { type: 'next' }).screen).toBe('domain');
    // Closing it lands on More, which says where her mail goes from.
    const closed = play(open, { type: 'domain-seen' });
    expect(closed.screen).toBe('more');
    expect(homeDomain(closed)).toBe('server');
    const seen = seed('domain-smtp-seen');
    expect(seen.screen).toBe('home');
    expect(addressDone(seen.domain)).toBe(true);
    expect(play(seen, { type: 'next' }).screen).toBe('reaches');
  });

  it('never counts as seen on a server that can send from her own address', () => {
    const ses = play(seed('domain-records'), { type: 'domain-seen' });
    expect(ses.domain.serverSeen).toBe(false);
    expect(homeDomain(ses)).toBe('none');
    expect(play(ses, { type: 'go', screen: 'home' }, { type: 'next' }).screen).toBe('domain');
  });
});
