import { describe, expect, it } from 'vitest';
import { minimumCents } from '../../../../prototype/data/balance.ts';
import {
  AFTER_DRAFT,
  AFTER_SEND,
  BALANCE,
  costCents,
  costWords,
  countsOf,
  DEFAULT_LIMIT,
  DRAFT_CENTS,
  everyone,
  FATIGUE_LIMIT,
  HELD_CARD,
  LIMITS,
  PEOPLE,
  SEND_CENTS,
  SHORT_CARD,
  spentWords,
  TOO_MANY,
  takenCents,
  UPDATE,
  UPDATED_AT,
  usd,
} from '../../../../prototype/data/facts.ts';
import { SENDS_CENTS, sendEntries } from '../../../../prototype/data/ledger.ts';
import { sheet } from '../../../../prototype/data/people.ts';
import { csvReview } from '../../../../prototype/data/reviews.ts';
import { fatiguedAt } from '../../../../prototype/data/topics.ts';
import { named, results } from '../../../../prototype/data/update.ts';
import { noPeople, type PeopleAction, reducePeople } from '../../../../prototype/people-store.ts';
import { flowNewScenes } from '../../../../prototype/scenes-flow-new.ts';
import { flowsScenes } from '../../../../prototype/scenes-flows.ts';
import { sendScenes } from '../../../../prototype/scenes-send.ts';
import { templateScenes } from '../../../../prototype/scenes-templates.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { gateNow } from '../../../../prototype/send-gate.ts';

/** Every dollar amount written anywhere in a scene's props. */
const dollars = (value: unknown): string[] => JSON.stringify(value).match(/\$\d+\.\d{2,4}/g) ?? [];

describe('one source for every number', () => {
  it('the balance goes $1.94 after her emails so far, then $1.93 after the draft, then $1.90 after the send', () => {
    expect([usd(BALANCE), usd(AFTER_DRAFT), usd(AFTER_SEND)]).toEqual(['$1.94', '$1.93', '$1.90']);
    // All her emails add up in one running total, and a cent leaves each time it reaches one.
    expect(SENDS_CENTS).toBe(sendEntries.reduce((n, e) => n + e.cents, 0));
    expect(SENDS_CENTS).toBe(
      takenCents(
        0,
        sendEntries.reduce((n, e) => n + (e.sends?.sent ?? 0), 0),
      ),
    );
    expect(200 - 1 - SENDS_CENTS).toBe(BALANCE);
    // Codes sent without a flow are in the history; a reset that is not connected is not.
    const names = sendEntries.map((e) => e.sends?.name);
    expect(names).toContain('Login code');
    expect(names).not.toContain('Password reset');
    expect(seed('section-balance').balance).toBe(BALANCE);
    expect(seed('update-card').balance).toBe(AFTER_DRAFT);
    expect(gateNow(seed('update-card')).cost).toBe(SEND_CENTS);
  });

  it("a flow's cost reads the rail's balance and the card's rate", () => {
    for (const s of [...flowsScenes, ...flowNewScenes]) {
      const props = s.props as Record<string, unknown>;
      const text = JSON.stringify(props);
      for (const m of text.matchAll(/balance of (\$\d+\.\d{2})/g)) {
        expect(m[1], `${s.key} balance`).toBe(props.balance);
      }
    }
  });

  it('every scene of the card, the rail and the templates uses one of those amounts', () => {
    // The worlds' balances, from their histories: now, after the draft and the send; short and
    // held a month on, and held after the smallest top-up; and the too-many world, where nothing goes.
    const ready = HELD_CARD + minimumCents;
    const allowed = new Set(
      [
        BALANCE,
        AFTER_DRAFT,
        AFTER_SEND,
        SEND_CENTS,
        DRAFT_CENTS,
        0,
        minimumCents,
        SHORT_CARD,
        SEND_CENTS - SHORT_CARD,
        HELD_CARD,
        SEND_CENTS - HELD_CARD,
        ready,
        ready - SEND_CENTS,
        TOO_MANY.balance,
      ].map(usd),
    );
    expect(allowed.size).toBeGreaterThan(5);
    for (const s of [...sendScenes, ...templateScenes]) {
      const props = s.props as Record<string, unknown>;
      // The rail's balance and the card's balance are one number in a scene.
      const rail = props.balance;
      if (typeof rail === 'string') expect(allowed.has(rail), `${s.key} rail ${rail}`).toBe(true);
      for (const amount of dollars(props)) {
        if (amount.length > 5) continue; // a rate such as $0.0001
        expect(allowed.has(amount) || amount === '$24.00', `${s.key} says ${amount}`).toBe(true);
      }
    }
  });

  it("an import never says yes for people: the file's blanks come in as haven't answered", () => {
    const steps: PeopleAction[] = [
      { type: 'people-source', source: 'spreadsheet' },
      { type: 'people-file', file: sheet.file },
      { type: 'people-import' },
    ];
    const after = steps.reduce(reducePeople, noPeople);
    expect(noPeople.answer).toBe('unsure');
    expect(after.total).toBe(csvReview.people);
    expect(after.consent.email.agreed).toBe(csvReview.said);
    expect(after.consent.email.unknown).toBe(csvReview.blank);
    // Only her deliberate yes counts the blanks.
    const yes = [...steps.slice(0, 2), { type: 'people-answer', answer: 'yes' } as const];
    const said = [...yes, { type: 'people-import' } as const].reduce(reducePeople, noPeople);
    expect(said.consent.email.agreed).toBe(csvReview.people);
    // Her app's signups, her file and Stripe together are everyone: 287 agreed of 300.
    const all = seed('people-in').people;
    expect(all.total).toBe(PEOPLE.total);
    expect(all.consent.email).toEqual(countsOf(everyone, 'email'));
    expect([PEOPLE.total, PEOPLE.agreed, PEOPLE.unanswered, PEOPLE.stopped]).toEqual([
      300, 287, 12, 1,
    ]);
  });

  it("an email's price is the brief's and one rule for every send: about $0.0001 an email", () => {
    // $0.10 per 1,000 plus 20% (Q19): 100,000 emails are $1.20.
    expect(costCents(100_000)).toBe(1200);
    expect(costCents(UPDATE.agreed)).toBe(SEND_CENTS);
    // No minimum per send: 14 emails from a fresh total take nothing; 200 take $0.02.
    expect(takenCents(0, 14)).toBe(0);
    expect(takenCents(0, 200)).toBe(2);
    expect(spentWords(14)).toBe('about $0.0017, in your running total');
    expect(costWords(12)).toBe('at most $0.01');
    // What a card shows before it goes is never less than what it takes, wherever the total stands.
    for (let milli = 0; milli < 1000; milli += 7) {
      for (const n of [1, 12, 14, 91, 287, 1000]) {
        expect(costCents(n), `${n} at ${milli}`).toBeGreaterThanOrEqual(takenCents(milli, n));
      }
    }
  });

  it('every flow scene says what its sends have taken, never a cent per flow', () => {
    for (const s of [...flowsScenes, ...flowNewScenes]) {
      const text = JSON.stringify(s.props);
      expect(text, s.key).not.toMatch(/sent so far cost/);
    }
  });

  it('the weekly limit is one of the choices, and the fatigue scene skips at it', () => {
    expect(LIMITS).toContain(DEFAULT_LIMIT);
    expect(LIMITS).toContain(FATIGUE_LIMIT);
    expect(fatiguedAt(DEFAULT_LIMIT)).toBe(0);
    expect(fatiguedAt(FATIGUE_LIMIT)).toBe(6);
  });

  it('nobody is both skipped and bounced, or skipped and opened', () => {
    const skipped = new Set(
      everyone.filter((p) => p.consent.email.state !== 'agreed').map((p) => p.name),
    );
    for (const list of [named.bounced, named.opened, named.clicked, named.replied, named.spam]) {
      for (const x of list) expect(skipped.has(x.who), x.who).toBe(false);
    }
    // Nobody skipped for too many emails opened it either.
    const opened = new Set(named.opened.map((x) => x.who));
    for (const x of named.fatigued) expect(opened.has(x.who), x.who).toBe(false);
  });

  it('the results were last updated on the last day the chart draws', () => {
    expect(UPDATED_AT.startsWith('2026-11-22')).toBe(true);
    expect(PEOPLE.agreed + PEOPLE.skipped).toBe(PEOPLE.total);
    // The update went to her beta users who agreed: the skipped are the rest of them.
    expect(UPDATE.agreed + UPDATE.skipped).toBe(UPDATE.audience);
    expect(results.sent).toBe(UPDATE.agreed);
  });
});
