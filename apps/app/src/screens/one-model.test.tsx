import { describe, expect, it } from 'vitest';
import { entriesOf } from '../../../../prototype/balance-store.ts';
import {
  AFTER_SEND,
  agreesTo,
  allSends,
  askSend,
  BALANCE,
  byName,
  countsOf,
  everyone,
  PEOPLE,
  sendOf,
  sendsSoFar,
  updateSend,
  usd,
} from '../../../../prototype/data/facts.ts';
import { sampleFlows } from '../../../../prototype/data/flows.ts';
import { sendEntries } from '../../../../prototype/data/ledger.ts';
import { templates } from '../../../../prototype/data/templates.ts';
import { flowNewScenes } from '../../../../prototype/scenes-flow-new.ts';
import { peopleScenes } from '../../../../prototype/scenes-people.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Page, reduce } from '../../../../prototype/store.ts';

/** Every scene's props, as one list of plain values to walk. */
const walk = (value: unknown, visit: (o: Record<string, unknown>) => void): void => {
  if (Array.isArray(value)) {
    for (const v of value) walk(v, visit);
  } else if (value && typeof value === 'object') {
    visit(value as Record<string, unknown>);
    for (const v of Object.values(value)) walk(v, visit);
  }
};
const LABEL: Record<string, string> = {
  agreed: 'Agreed',
  unknown: "Hasn't answered",
  'not-agreed': 'Said no',
  stopped: 'Asked us to stop',
};
const WHY = /([A-Z][a-z]+ [A-Z][a-z]+): (asked us to stop|hasn't answered|said no)/g;
const hana = byName('Hana Okafor');

/** The history's total: the credits less the draws, as the balance screen lists them. */
const total = (page: Page) =>
  entriesOf(page.funds, page.profile !== null, true).reduce(
    (sum, e) => sum + (e.kind === 'credit' ? e.cents : e.kind === 'draw' ? -e.cents : 0),
    0,
  );

describe('one model: people, sends and the balance', () => {
  it("a person's consent and stop read the same on every screen", () => {
    expect(hana?.consent.email.state).toBe('stopped');
    expect(PEOPLE.stopped).toBe(countsOf(everyone, 'email').stopped);
    for (const s of peopleScenes) {
      walk(s.props, (o) => {
        // A row naming someone with a consent label says what their record says.
        const p = typeof o.name === 'string' ? byName(o.name) : undefined;
        if (p && typeof o.consentLabel === 'string') {
          expect(o.consentLabel, `${s.key} ${p.name}`).toBe(LABEL[p.consent.email.state]);
        }
        // Every count of "Asked us to stop" on email is the list's.
        if (o.channel === 'Email' && Array.isArray(o.counts)) {
          const stop = o.counts.find((x: { label: string }) => x.label === 'Asked us to stop');
          expect(stop?.count, s.key).toBe(String(PEOPLE.stopped));
        }
      });
      // "Name: why" anywhere in a scene matches that person's record.
      for (const m of JSON.stringify(s.props).matchAll(WHY)) {
        const p = byName(m[1] ?? '');
        if (!p) continue;
        const state = {
          'asked us to stop': 'stopped',
          "hasn't answered": 'unknown',
          'said no': 'not-agreed',
        }[m[2] ?? ''];
        expect(p.consent.email.state, `${s.key} ${m[0]}`).toBe(state);
      }
    }
    // The store counts the same: her stop counts, and the ask goes only to those who haven't answered.
    const page = seed('consent');
    expect(page.people.consent.email).toEqual(countsOf(everyone, 'email'));
    expect(page.people.consent.email.unknown).toBe(askSend.to.length);
  });

  it('no update, ask or marketing flow includes someone who has not agreed or asked to stop', () => {
    for (const s of allSends) {
      // A receipt, a sign-in code or a reply goes to everyone it is for, so only these are checked.
      const marketing = s.topic !== null || s.kind === 'ask' || s.kind === 'update';
      for (const id of s.to) {
        const p = everyone.find((x) => x.id === id);
        expect(p, `${s.id} ${id}`).toBeDefined();
        if (!p || !marketing) continue;
        expect(p.consent.email.state === 'stopped', `${s.id} emails ${p.name}`).toBe(false);
        if (s.topic !== null) expect(agreesTo(p, s.topic), `${s.id} emails ${p.name}`).toBe(true);
      }
    }
    expect(updateSend.topic).toBe('updates');
    // The ask goes only to people who haven't answered: never to Hana, who asked us to stop.
    expect(
      askSend.to.every(
        (id) => everyone.find((p) => p.id === id)?.consent.email.state === 'unknown',
      ),
    ).toBe(true);
    expect(askSend.to).not.toContain(hana?.id);
    expect(askSend.skipped).toContain(hana?.id);
    // A marketing flow has a topic; receipts, codes and resets go to everyone they are for.
    for (const f of sampleFlows()) expect(f.topic === null, f.id).toBe(f.transactional === true);
  });

  it('the welcome includes nobody imported', () => {
    const welcome = sendOf('welcome');
    expect(welcome?.to.length).toBeGreaterThan(0);
    for (const id of welcome?.to ?? []) {
      expect(everyone.find((p) => p.id === id)?.origin.source, id).toBe('events');
    }
    // The scene of who finished it names only people who signed up in her app.
    type Group = { id: string; names: string[]; rest: string[] };
    const none = flowNewScenes.find((s) => s.key === 'flow-people-none');
    const groups = ((none?.props ?? {}) as { groups?: Group[] }).groups ?? [];
    const finished = groups.find((g) => g.id === 'finished');
    expect(finished?.names.length).toBeGreaterThan(0);
    for (const name of [...(finished?.names ?? []), ...(finished?.rest ?? [])]) {
      expect(byName(name)?.origin.source, name).toBe('events');
    }
  });

  it('every send shown anywhere has its line in the balance history, and the history adds up', () => {
    // Each send so far has one line, with its emails; templates and flows say the same count.
    for (const s of sendsSoFar) {
      const line = sendEntries.find((e) => e.id === `e-sends-${s.id}`);
      expect(line?.sends?.sent, s.id).toBe(s.to.length);
    }
    for (const t of templates.filter((x) => x.last)) {
      expect(sendOf(t.id)?.to.length, t.id).toBe(t.last?.count);
    }
    for (const f of sampleFlows()) expect(f.sent, f.id).toBe(sendOf(f.id)?.to.length ?? 0);
    // Nothing that hasn't gone is shown as sent: the update and the ask are still to come.
    expect(templates.find((x) => x.id === updateSend.template)?.last).toBeUndefined();
    expect(templates.find((x) => x.id === 'dark-mode')?.last).toBeUndefined();
    // The history adds up to the balance, before and after the update, and a month on.
    expect(total(seed('section-balance'))).toBe(BALANCE);
    const sent = seed('update-sent');
    expect(usd(sent.balance)).toBe(usd(AFTER_SEND));
    expect(total(sent)).toBe(sent.balance);
    expect(
      entriesOf(sent.funds, true, true).some((e) => e.sends?.sent === updateSend.to.length),
    ).toBe(true);
    for (const state of ['balance-low', 'balance-zero'] as const) {
      const page = seed(state);
      expect(total(page), state).toBe(page.balance);
    }
    expect(seed('balance-low').balance).toBe(40);
    expect(seed('balance-zero').balance).toBe(0);
    // The ask she sends from Who agreed draws its line too.
    const after = reduce(seed('consent'), { type: 'people-ask' });
    expect(total(after)).toBe(after.balance);
    expect(entriesOf(after.funds, true, true)[0]?.sends?.sent).toBe(askSend.to.length);
  });
});
