/**
 * The prototype's invariants (C-143; the ape-prototype skill): what every screen reads the same, held
 * in each named state and after each journey step, over the store and seeds as they are. Each is a
 * sentence that would make two screens disagree if it broke. C-138's three (a flow's counts and the
 * names behind them) stay in `apps/app/src/screens/timing.test.tsx`, the inbox's in
 * `inbox-invariants.test.ts`. It runs with the app's tests (`apps/app/vitest.config.mts`).
 */
import { describe, expect, it } from 'vitest';
import { historyOf, totalOf } from './balance-store.ts';
import { flowsNow } from './flow-now.ts';
import { journeys } from './journeys.ts';
import { peopleNow } from './people-now.ts';
import { personGrid } from './person-grid.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { seed, states } from './seeds.ts';
import { type Page, reduce } from './store.ts';
import { panelNow } from './thread-person-now.ts';

/** The app's English words, for the invariants that compare what two screens say. */
const en = commonFor();
const noop = () => {};

/** Each invariant: what it says, and whether a page keeps it. */
const INVARIANTS: readonly [string, (page: Page) => boolean][] = [
  [
    // The balance on every screen is her history's total, and never below zero (signed out, she
    // has no workspace and so no balance yet).
    'the balance is the history’s total, in whole cents, never below zero',
    (page) => {
      const total = totalOf(historyOf(page));
      return !page.signedIn || (page.balance === total && Number.isInteger(total) && total >= 0);
    },
  ],
  [
    // A send's line in the history and the send in the sends list are one and the same.
    'each send that went has one line in the history, and each line its send',
    (page) => {
      const went = page.sent.filter((s) => s.went).map((s) => `e-sends-${s.id}`);
      const lines = page.funds.extra.filter((e) => e.what === 'sends').map((e) => e.id);
      return went.length === lines.length && went.every((id) => lines.includes(id));
    },
  ],
  [
    // The counts on Home, People and the update are counted from the one list.
    'the people count is her list’s length',
    (page) => page.people.total === peopleNow(page.people).length,
  ],
  [
    'a send never both reaches and skips the same person',
    (page) => page.sent.every((s) => !s.skipped.some((id) => s.to.includes(id))),
  ],
  [
    // A flow's counts, its people page and a person's own page say the same.
    'each person is in a flow once',
    (page) =>
      flowsNow(page).every((f) => new Set(f.people.map((x) => x.name)).size === f.people.length),
  ],
  [
    'nobody who asked us to stop is still in a marketing flow',
    (page) => {
      const list = peopleNow(page.people);
      return flowsNow(page).every(
        (f) =>
          f.topic === null ||
          f.people.every(
            (x) =>
              (x.state !== 'waiting' && x.state !== 'held') ||
              list.find((p) => p.name === x.name)?.consent.email.state !== 'stopped',
          ),
      );
    },
  ],
  [
    // The person beside a thread (C-145) and their own page read one record: the same Email word,
    // the stop whenever the page shows it, and no topic the page doesn't show as a yes by email.
    'the person beside a thread says what their page says',
    (page) => {
      // Only someone with a thread is ever beside one.
      const beside = new Set(page.inbox.convs.map((x) => x.with));
      return peopleNow(page.people)
        .filter((person) => beside.has(person.name))
        .every((person) => {
          const rows = personGrid(person, page, en).rows;
          const panel = panelNow(page, en, noop, person.name);
          const said = panel.agreed ?? [];
          const email = (r: (typeof rows)[number]) => r.cells[0]?.state;
          const stopped =
            person.consent.email.state === 'stopped' ||
            (rows.length > 0 && rows.every((r) => email(r) === 'stopped'));
          const yes = rows.filter((r) => email(r) === 'agreed').map((r) => r.label);
          const sameWord =
            panel.consent === en.t(`app.thread.person.consent.${person.consent.email.state}`);
          return (
            sameWord &&
            (stopped
              ? said.length === 1 && said[0]?.state === 'stopped'
              : said.length === yes.length && said.every((a) => yes.includes(a.label)))
          );
        });
    },
  ],
];

/** The invariants a page breaks, by what they say: none, when it keeps them all. */
const broken = (page: Page): string[] =>
  INVARIANTS.filter(([, holds]) => !holds(page)).map(([says]) => says);

describe('in each named state', () => {
  it.each(states.map((s) => s.key))('%s keeps every invariant', (key) => {
    expect(broken(seed(key))).toEqual([]);
  });
});

describe('after each journey step', () => {
  it.each(journeys.map((j) => [j.key, j] as const))('%s keeps every invariant', (_key, j) => {
    let page = seed(j.base);
    j.steps.forEach((step, at) => {
      page = step.actions.reduce(reduce, page);
      // Each step lands on the screen it says, so the panel and the app show the same.
      expect({ at, screen: page.screen, broken: broken(page) }).toEqual({
        at,
        screen: step.screen,
        broken: [],
      });
    });
  });
});

describe('the invariants themselves', () => {
  it('catch a page that breaks them', () => {
    const page = seed('section-balance');
    expect(broken(page)).toEqual([]);
    const off = { ...page, balance: page.balance + 1 };
    expect(broken(off)).toEqual([
      'the balance is the history’s total, in whole cents, never below zero',
    ]);
    const lost = { ...page, sent: page.sent.slice(1) };
    expect(broken(lost)).toContain(
      'each send that went has one line in the history, and each line its send',
    );
    const recounted = { ...page, people: { ...page.people, total: page.people.total + 1 } };
    expect(broken(recounted)).toEqual(['the people count is her list’s length']);
  });
});
