import { describe, expect, it } from 'vitest';
import { historyOf, totalOf } from '../../../../prototype/balance-store.ts';
import { didSince } from '../../../../prototype/data/activity.ts';
import { HELD_CARD, SHORT_CARD, TOO_MANY } from '../../../../prototype/data/facts.ts';
import {
  agreesTo,
  askable,
  askableFor,
  consentOf,
  everyone,
  topicEntry,
} from '../../../../prototype/data/roster.ts';
import { AUDIENCE_TAG, type SendRec, updateOf } from '../../../../prototype/data/sends.ts';
import { CHOSE_FROM, CHOSE_ON, topicState, visitor } from '../../../../prototype/data/topics.ts';
import { flowsNow } from '../../../../prototype/flow-now.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { peopleNow } from '../../../../prototype/people-now.ts';
import { seed, states } from '../../../../prototype/seeds.ts';
import { gateNow, updateNow } from '../../../../prototype/send-gate.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import { topicsNow } from '../../../../prototype/topics-now.ts';

const CHANNELS = ['email', 'text', 'push'] as const;
const DID = { pays: 'paid', replies: 'replied' } as const;

/** A send that needs a yes: an update, an ask, or a flow or template about a topic. */
const marketing = (s: SendRec) => s.topic !== null || s.kind === 'ask' || s.kind === 'update';

/** Her list as it was when a send went: stops and choices made after it don't count against it. */
const listAt = (page: Page, at: string) =>
  peopleNow({
    imports: page.people.imports,
    stops: page.people.stops.filter((x) => x.at <= at),
    answers: page.people.answers.filter((x) => (x.entry.at ?? '') <= at),
  });

function consentHolds(page: Page, where: string) {
  const list = peopleNow(page.people);
  // Every count is the list's own, on People, Who agreed, the update's card and Topics.
  expect(page.people.total, where).toBe(list.length);
  expect(page.people.consent, where).toEqual(consentOf(list));
  const beta = list.filter((p) => p.tags.includes(AUDIENCE_TAG));
  const gate = gateNow(page);
  expect(gate.agreed + gate.skipped, where).toBe(beta.length);
  expect(gate.stopped, where).toBe(beta.filter((p) => p.consent.email.state === 'stopped').length);
  expect(gate.declined, where).toBe(
    beta.filter((p) => topicEntry(p, page.send.topic).state === 'not-agreed').length,
  );
  // Every topic counts from each one's record: who agrees, and who its ask may go to.
  const topics = topicsNow(page);
  for (const t of topics) {
    expect(t.agreed, `${where} ${t.id} agreed`).toBe(list.filter((p) => agreesTo(p, t.id)).length);
    if (t.from !== 'import') {
      expect(t.askable, `${where} ${t.id} askable`).toBe(
        list.filter((p) => askableFor(p, t.id)).length,
      );
    }
  }
  // A stop covers every topic and every channel: nothing reads "hasn't answered" for them.
  for (const p of list.filter((x) => page.people.stops.some((s) => s.id === x.id))) {
    for (const t of topics) {
      for (const ch of CHANNELS) {
        expect(topicState(p.consent[ch], t, ch), `${where} ${p.name} ${t.id} ${ch}`).toBe(
          'stopped',
        );
      }
    }
    // And no ask is offered to them: not the consent ask, not a topic's.
    expect(
      askable(list).some((x) => x.id === p.id),
      `${where} ${p.name} asked`,
    ).toBe(false);
    for (const t of topics) expect(askableFor(p, t.id), `${where} ${p.name} ${t.id}`).toBe(false);
  }
}

/**
 * What she saved on her page is on her record, and every topic and send reads it: a topic she
 * turned on counts her as agreed and its ask skips her; one she turned off keeps her out of its
 * sends. A stop from everything since wins over both.
 */
function choicesHold(page: Page, off: readonly string[], where: string) {
  const list = peopleNow(page.people);
  const her = list.find((p) => p.id === visitor.id);
  expect(her, where).toBeDefined();
  if (!her || her.consent.email.state === 'stopped') return;
  for (const t of topicsNow(page)) {
    const e = topicEntry(her, t.id);
    const on = !off.includes(t.id);
    expect([e.state, e.from, e.at], `${where} ${t.id}`).toEqual([
      on ? 'agreed' : 'not-agreed',
      CHOSE_FROM,
      CHOSE_ON,
    ]);
    const send = updateOf(list, page.now, t.id);
    expect(send.to.includes(her.id), `${where} ${t.id} sends`).toBe(on);
    if (on) {
      expect(t.agreed, `${where} ${t.id} counts her`).toBeGreaterThan(0);
      expect(t.from, `${where} ${t.id} from`).not.toBe('none');
    }
    expect(askableFor(her, t.id), `${where} ${t.id} ask`).toBe(false);
  }
  // The update she would get now is the one the card and its people read.
  const update = updateNow(page);
  expect(update.to.includes(her.id), `${where} update`).toBe(!off.includes(page.send.topic));
}

function sendsHold(page: Page, where: string) {
  // A forget that ran (C-042) leaves its own anonymous ID where the person's was: counted, unnamed.
  const forgot = new Set(
    page.privacy.requests
      .filter((r) => r.type === 'deletion' && r.status === 'done')
      .map((r) => r.id),
  );
  for (const s of page.sent) {
    const to = s.to.filter((id) => !forgot.has(id));
    for (const id of to) {
      expect(
        everyone.some((p) => p.id === id),
        `${where} ${s.id} ${id}`,
      ).toBe(true);
    }
    if (s.id === 'welcome') {
      // The welcome is for people who sign up in her app, never anyone she imported.
      for (const id of to) {
        const p = everyone.find((x) => x.id === id);
        expect(p?.origin.source, `${where} welcome ${p?.name}`).toBe('events');
      }
    }
    if (!marketing(s)) continue;
    const then = listAt(page, s.at);
    for (const id of to) {
      const p = then.find((x) => x.id === id);
      expect(p, `${where} ${s.id} reaches someone not in her list`).toBeDefined();
      if (!p) continue;
      expect(p.consent.email.state, `${where} ${s.id} reaches ${p.name}`).not.toBe('stopped');
      if (s.kind === 'ask') expect(p.consent.email.state, `${where} ask ${p.name}`).toBe('unknown');
      if (s.topic !== null) expect(agreesTo(p, s.topic), `${where} ${s.id} ${p.name}`).toBe(true);
    }
  }
}

function historyHolds(page: Page, where: string) {
  const entries = historyOf(page);
  // Signed out there is no workspace and no balance; signed in, the balance is the history's total.
  if (page.signedIn) expect(totalOf(entries), `${where} total`).toBe(page.balance);
  const ids = page.sent.map((s) => s.id);
  expect(new Set(ids).size, `${where} send ids`).toBe(ids.length);
  for (const s of page.sent) {
    const line = entries.find((e) => e.id === `e-sends-${s.id}`);
    expect(line?.sends?.sent, `${where} ${s.id} line`).toBe(s.to.length);
  }
  for (const e of entries.filter((x) => x.sends)) {
    expect(
      ids.map((x) => `e-sends-${x}`),
      `${where} ${e.id} has no send`,
    ).toContain(e.id);
  }
}

function flowsHold(page: Page, where: string) {
  const list = peopleNow(page.people);
  for (const f of flowsNow(page)) {
    for (const x of f.people.filter((y) => y.state === 'waiting' || y.state === 'held')) {
      // Its "stops for" rule removes anyone who met it after getting in.
      for (const rule of f.stopsFor) {
        expect(didSince(x.name, DID[rule], x.entered), `${where} ${f.id} keeps ${x.name}`).toBe(
          undefined,
        );
      }
      // A marketing flow keeps nobody who asked us to stop, or who doesn't agree to its topic.
      const p = list.find((y) => y.name === x.name);
      if (f.topic !== null && p) {
        expect(agreesTo(p, f.topic), `${where} ${f.id} keeps ${x.name}`).toBe(true);
      }
    }
  }
}

const holds = (page: Page, where: string) => {
  consentHolds(page, where);
  sendsHold(page, where);
  historyHolds(page, where);
  flowsHold(page, where);
};

describe('journeys hold the rules of the one model', () => {
  for (const j of journeys) {
    it(`${j.key}: every step`, () => {
      let page = seed(j.base);
      holds(page, `${j.key} base`);
      // What she last saved on her page, once she has.
      let saved: readonly string[] | undefined;
      j.steps.forEach((step, i) => {
        page = step.actions.reduce(reduce, page);
        if (step.actions.some((a) => a.type === 'topics-public-save')) saved = page.topics.off;
        holds(page, `${j.key} step ${i + 1}`);
        if (saved) choicesHold(page, saved, `${j.key} step ${i + 1}`);
      });
      if (j.key === 'j-public') expect(saved, 'j-public saves her choices').toEqual([]);
    });
  }

  it('her page writes her choices to her record: off keeps her out, on counts her in', () => {
    const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
    const open = play(seed('public-confirmed'), { type: 'topics-public' });
    // It opens on her record: newsletter and updates on, offers not answered so off.
    expect(open.topics.off).toEqual(['offers']);
    const noUpdates = play(
      open,
      { type: 'topics-toggle', id: 'updates' },
      { type: 'topics-public-save' },
    );
    holds(noUpdates, 'updates off');
    choicesHold(noUpdates, ['updates', 'offers'], 'updates off');
    expect(gateNow(noUpdates).declined).toBe(1);
    // Coming back, the page shows what she chose, and she can change it again.
    const back = play(noUpdates, { type: 'topics-public' });
    expect(back.topics.off).toEqual(['updates', 'offers']);
    const again = play(
      back,
      { type: 'topics-toggle', id: 'updates' },
      { type: 'topics-public-save' },
    );
    holds(again, 'updates on again');
    choicesHold(again, ['offers'], 'updates on again');
    expect(gateNow(again).declined).toBe(0);
  });

  it('every named state holds them too', () => {
    for (const s of states) holds(seed(s.key), s.key);
  });

  it('a stop from everything is dated after the update reached her, and nothing follows it', () => {
    const gone = seed('person-stopped');
    const stop = gone.people.stops[0];
    expect(stop).toBeDefined();
    const update = gone.sent.find((s) => s.id === 'update');
    expect(update?.to).toContain(stop?.id);
    expect((update?.at ?? '') < (stop?.at ?? '')).toBe(true);
    const sent = reduce(gone, { type: 'people-ask' });
    expect(sent.sent.find((s) => s.id === 'ask')?.to).not.toContain(stop?.id);
  });

  it('Ana left the trial flow when she paid, 25 minutes after her trial ended', () => {
    const trial = flowsNow(seed('flow-people')).find((f) => f.id === 'trial');
    const ana = trial?.people.find((x) => x.name === 'Ana Ruiz');
    expect(ana?.state).toBe('left');
    expect(ana?.why).toBe('paid');
    const minutes = (Date.parse(ana?.left ?? '') - Date.parse(ana?.entered ?? '')) / 60_000;
    expect(minutes).toBe(25);
  });

  it('a held update follows from its history: scheduled, codes overnight, then short', () => {
    const held = seed('update-held');
    expect(held.send.delivery).toBe('held');
    expect(held.sent.some((s) => s.id === 'code-overnight')).toBe(true);
    expect(gateNow(held).short).toBe(true);
    const short = seed('update-short');
    expect(gateNow(short).short).toBe(true);
    expect(totalOf(historyOf(short))).toBe(short.balance);
  });

  it("the card scenes' short, held and too-many numbers are the store's", () => {
    expect(seed('update-short').balance).toBe(SHORT_CARD);
    expect(seed('update-held').balance).toBe(HELD_CARD);
    const many = seed('update-toomany');
    const g = gateNow(many);
    expect(g.tooMany).toBe(true);
    expect([g.agreed, g.total, g.skipped, g.cost]).toEqual([
      TOO_MANY.agreed,
      TOO_MANY.audience,
      TOO_MANY.skipped,
      0,
    ]);
    expect(many.balance).toBe(TOO_MANY.balance);
  });
});
