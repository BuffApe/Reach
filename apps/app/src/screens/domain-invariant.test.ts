import { describe, expect, it } from 'vitest';
import { journeys } from '../../../../prototype/journeys.ts';
import { seed, states } from '../../../../prototype/seeds.ts';
import type { Delivery } from '../../../../prototype/send-store.ts';
import { type Page, reduce } from '../../../../prototype/store.ts';

/** An update in these has left, or is leaving, for her people. */
const GONE: ReadonlySet<Delivery> = new Set<Delivery>(['sending', 'retrying', 'sent']);

/**
 * Q7 (C-011): until her own address is ready, mail goes only to her. Her people are the roster's,
 * and she is not one of them, so any send that went to a person went to someone else.
 */
function onlyHer(page: Page, where: string) {
  if (page.domain.status === 'ready') return;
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
