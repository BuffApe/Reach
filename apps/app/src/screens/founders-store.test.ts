import { describe, expect, it } from 'vitest';
import { onceById } from '../../../../prototype/data/onetime.ts';
import { playbookById } from '../../../../prototype/data/playbooks-own.ts';
import {
  lineAt,
  lineFrom,
  lineTop,
  visitor,
  WAITLIST_WEEK,
  waitlistWords,
} from '../../../../prototype/data/waitlist.ts';
import { isFounders } from '../../../../prototype/founders-page.ts';
import { founderJourneys } from '../../../../prototype/journeys-founders.ts';
import { nudgeOf } from '../../../../prototype/nudges-props.ts';
import { isNudge, likeFlow, nudgeNeed } from '../../../../prototype/nudges-store.ts';
import { isOnce, onceProps } from '../../../../prototype/once-props.ts';
import { investorBlock, investorsOf, updateWaiting } from '../../../../prototype/onetime-store.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { founderStates } from '../../../../prototype/seeds-founders.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import { pageStateOf } from '../../../../prototype/waitlist-page-props.ts';
import { homeWaitlist, waitlistOf, waitlistRow } from '../../../../prototype/waitlist-props.ts';
import {
  confirmedOf,
  isFull,
  letCount,
  movesOf,
  waitingOf,
} from '../../../../prototype/waitlist-store.ts';

const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const c = commonFor();
const tap = () => {};
const w = (page: Page) => page.reaches.waitlist;

describe('the waitlist (C-035)', () => {
  it('turns on, a week on counts only the confirmed, and closes keeping every place', () => {
    const ready = seed('waitlist-ready');
    expect(w(ready).state).toBe('ready');
    expect(movesOf(ready)).toBe('friends');
    const on = seed('waitlist-on');
    expect(on.reaches.playbooks.on.waitlist).toBe('on');
    expect(w(on).justOn).toBe(true);
    const week = seed('waitlist-week');
    expect(confirmedOf(w(week))).toBe(WAITLIST_WEEK.confirmed);
    expect(w(week).promised).toBe(waitlistWords.reward);
    // A second week on, or turning off what is not on, changes nothing.
    expect(play(week, { type: 'waitlist-week' })).toEqual(week);
    expect(play(ready, { type: 'waitlist-off' })).toEqual(ready);
    const off = seed('waitlist-off');
    expect(off.reaches.playbooks.on.waitlist).toBe('off');
    expect(confirmedOf(w(off))).toBe(WAITLIST_WEEK.confirmed);
  });

  it('lets in only a whole number she can, that her balance covers, while sending is on', () => {
    const letting = seed('waitlist-let');
    expect(letCount(w(letting))).toBe(50);
    const done = seed('waitlist-let-done');
    expect(w(done).letIn).toBe(50);
    expect(waitingOf(w(done))).toBe(WAITLIST_WEEK.confirmed - 50);
    for (const text of ['abc', '0', '2.5', `${WAITLIST_WEEK.confirmed + 1}`]) {
      const p = play(letting, { type: 'waitlist-let-text', text });
      expect(letCount(w(p)), text).toBeUndefined();
      expect(w(play(p, { type: 'waitlist-let-send' })).letIn, text).toBe(0);
    }
    const paused = play(letting, { type: 'send-bounces' });
    expect(w(play(paused, { type: 'waitlist-let-send' })).letIn).toBe(0);
    expect(w(play(letting, { type: 'waitlist-let-close' })).letting).toBe(false);
  });

  it('after letting N in, the top of the line starts at N + 1, and nobody let in is on it (PLAY-01)', () => {
    const waitlist = playbookById('waitlist');
    if (!waitlist) throw new Error('no waitlist');
    const parts = (page: Page) => waitlistOf(page, waitlist, c, tap).waitlist;
    const before = parts(seed('waitlist-let'))?.line?.top ?? [];
    expect(before.map((r) => r.place)).toEqual(['#1', '#2', '#3', '#4', '#5']);
    expect(before[0]?.email).toBe(lineTop[0]?.email);
    const done = seed('waitlist-let-done');
    const top = parts(done)?.line?.top ?? [];
    expect(top.map((r) => r.place)).toEqual(['#51', '#52', '#53', '#54', '#55']);
    expect(top.map((r) => r.email)).toEqual(lineFrom(50, 5).map((r) => r.email));
    const letIn = new Set(lineFrom(0, 50).map((r) => r.email));
    expect(top.some((r) => letIn.has(r.email))).toBe(false);
    // Letting more in again starts the sheet at the first still waiting.
    const again = play(done, { type: 'waitlist-let' }, { type: 'waitlist-let-text', text: '3' });
    expect(parts(again)?.letSheet?.who).toEqual(lineFrom(50, 3).map((r) => r.email));
  });

  it('runs the line as deep as people are let in, the same every time, one address each', () => {
    const line = lineFrom(0, 400);
    expect(line[0]).toEqual(lineTop[0]);
    expect(lineAt(51)).toEqual(lineAt(51));
    expect(new Set(line.map((r) => r.email)).size).toBe(400);
    expect(new Set(line.map((r) => r.id)).size).toBe(400);
    expect(line.every((r) => r.id.startsWith('wl-'))).toBe(true);
    expect(lineFrom(3, 0)).toEqual([]);
  });

  it('keeps the reward and letting in for the Owner, and does nothing offline but the page', () => {
    const sam = seed('waitlist-teammate');
    expect(play(sam, { type: 'waitlist-let' })).toEqual(sam);
    expect(play(sam, { type: 'waitlist-reward-edit' })).toEqual(sam);
    const offline: Page = { ...seed('waitlist-week'), net: 'offline' };
    expect(play(offline, { type: 'waitlist-off' })).toEqual(offline);
    expect(play(offline, { type: 'waitlist-visit' }).screen).toBe('waitlist-page');
  });

  it('warns once that people were promised the old reward, and emails nobody', () => {
    const warned = seed('waitlist-reward-warn');
    expect(w(warned).warned).toBe(true);
    expect(w(warned).reward).toBe(waitlistWords.reward);
    const sent = warned.sent.length;
    const changed = play(warned, { type: 'waitlist-reward-save' });
    expect(w(changed).reward).toBe(waitlistWords.rewardNew);
    expect(changed.sent.length).toBe(sent);
    // An empty reward is never saved; typing again asks again.
    const empty = play(warned, { type: 'waitlist-reward-text', text: '  ' });
    expect(play(empty, { type: 'waitlist-reward-save' })).toEqual(empty);
    expect(w(play(warned, { type: 'waitlist-reward-close' })).editing).toBe(false);
    // Before anyone joined, it changes at once.
    const fresh = play(
      seed('waitlist-on'),
      { type: 'waitlist-reward-edit' },
      { type: 'waitlist-reward-text', text: waitlistWords.rewardNew },
      { type: 'waitlist-reward-save' },
    );
    expect(w(fresh).reward).toBe(waitlistWords.rewardNew);
  });

  it('the page asks for an email, confirms by its link, says already, full and closed', () => {
    expect(pageStateOf(seed('waitlist-page'))).toBe('open');
    expect(pageStateOf(seed('waitlist-page-friend'))).toBe('friend');
    expect(pageStateOf(seed('waitlist-page-sent'))).toBe('sent');
    const confirmed = seed('waitlist-page-confirmed');
    expect(pageStateOf(confirmed)).toBe('confirmed');
    expect(confirmedOf(w(confirmed))).toBe(WAITLIST_WEEK.confirmed + 1);
    expect(pageStateOf(seed('waitlist-page-already'))).toBe('already');
    const full = seed('waitlist-page-full');
    expect(isFull(full)).toBe(true);
    expect(pageStateOf(full)).toBe('full');
    expect(pageStateOf(seed('waitlist-page-closed'))).toBe('closed');
    expect(w(seed('waitlist-page-rank')).returning).toBe(true);
    // A typo is not sent; confirming twice counts once; leaving gives the place back.
    const page = seed('waitlist-page');
    const typo = play(page, { type: 'waitlist-email', text: 'nope' }, { type: 'waitlist-join' });
    expect(pageStateOf(typo)).toBe('open');
    expect(play(page, { type: 'waitlist-confirm' })).toEqual(page);
    const left = play(confirmed, { type: 'waitlist-leave' });
    expect(pageStateOf(left)).toBe('left');
    expect(confirmedOf(w(left))).toBe(WAITLIST_WEEK.confirmed);
    expect(play(left, { type: 'waitlist-leave' })).toEqual(left);
    // The visitor who joined is on the list: joining again is only "already".
    const again = play(
      confirmed,
      { type: 'waitlist-visit' },
      { type: 'waitlist-email', text: visitor.email },
      { type: 'waitlist-join' },
    );
    expect(pageStateOf(again)).toBe('already');
    expect(lineTop.every((r) => r.id.startsWith('wl-'))).toBe(true);
  });

  it('its props reach only the waitlist, and Home only while it is on', () => {
    const check = playbookById('welcome');
    if (!check) throw new Error('no welcome');
    const week = seed('waitlist-week');
    expect(waitlistOf(week, check, c, tap)).toEqual({});
    expect(waitlistRow(week, check, c)).toEqual({});
    expect(homeWaitlist(seed('waitlist-ready'), c, tap)).toEqual({});
    const home = homeWaitlist(week, c, tap);
    expect(home.playbook?.numbers).toBe('248 confirmed');
    expect(home.playbook?.note).toContain('Passed 100 confirmed');
    const fresh = homeWaitlist(seed('waitlist-on'), c, tap);
    expect(fresh.playbook?.note).toBe('Open, waiting for the first confirmed sign-up.');
  });
});

describe('the updates sent once (C-036)', () => {
  it('starts the launch as a draft on the update, with its words and nothing charged', () => {
    const launch = seed('once-launch');
    const started = seed('once-launch-started');
    expect(started.screen).toBe('update');
    expect(started.send.drafted).toBe(true);
    expect(started.send.subject).toBe(onceById('launch')?.subject);
    expect(started.balance).toBe(launch.balance);
    expect(updateWaiting(started)).toBe(false);
  });

  it('sends the investor update once, one email each, from the balance; Sam only reads it', () => {
    const sheet = seed('once-investor-sheet');
    const sent = seed('once-investor-sent');
    const people = investorsOf(sheet);
    expect(people.length).toBeGreaterThan(0);
    const rec = sent.sent.find((s) => s.id.startsWith('investor'));
    expect(rec?.to).toEqual(people.map((p) => p.id));
    expect(sent.sent.length).toBe(sheet.sent.length + 1);
    expect(investorBlock(sent)).toBe('sent');
    expect(play(sent, { type: 'once-send' })).toEqual(sent);
    expect(play(sent, { type: 'once-body', text: 'x' })).toEqual(sent);
    const sam = seed('once-investor-teammate');
    const read = play(sam, { type: 'once-review' });
    expect(read.reaches.once.reviewing).toBe(true);
    expect(play(read, { type: 'once-send' })).toEqual(read);
    expect(play(read, { type: 'once-body', text: 'x' })).toEqual(read);
    expect(investorBlock(seed('once-investor-nobody'))).toBe('nobody');
    expect(investorBlock(play(sheet, { type: 'send-bounces' }))).toBe('paused');
    expect(investorBlock(seed('once-investor'))).toBeUndefined();
  });

  it('says what waits: another update not gone, a pause, an empty balance', () => {
    const started = seed('once-launch-started');
    const scheduled: Page = { ...started, send: { ...started.send, delivery: 'scheduled' } };
    const elsewhere = play(scheduled, { type: 'playbook-open', id: 'beta-feedback' });
    expect(updateWaiting(elsewhere)).toBe(true);
    const props = onceProps(elsewhere, tap, c);
    expect(props?.note?.title).toBe('Another update is waiting');
    expect(onceProps(seed('once-launch-paused'), tap, c)?.note?.title).toBe('Sending is paused');
    expect(onceProps(seed('once-launch-short'), tap, c)?.note?.title).toBe('Waiting for money');
    // The card says what it waits for, in a word, never "see why below" (PLAY-14).
    expect(onceProps(seed('once-launch-short'), tap, c)?.card?.checks).toBe('waits for money');
    expect(onceProps(seed('once-launch-paused'), tap, c)?.card?.checks).toBe(
      'waits: sending is paused',
    );
    expect(onceProps(seed('once-launch-postal'), tap, c)?.card?.checks).toBe(
      'waits for your address',
    );
    expect(onceProps(seed('once-launch-postal'), tap, c)?.note?.title).toBe('Postal address');
    // With her address, nothing holds the launch: its checks pass before it starts.
    const ready = onceProps(seed('once-launch'), tap, c);
    expect([ready?.note, ready?.card?.checksStatus]).toEqual([undefined, 'pass']);
    // Its line: who, when, the cost and the checks, each in a few words (PLAY-16).
    expect([ready?.card?.people, ready?.card?.time, ready?.card?.checks]).toEqual([
      '287 people',
      'tomorrow 10 AM their time',
      'checks pass',
    ]);
    expect(ready?.card?.topic).toBe('Product updates');
    // The card gets the words whole; its preview runs the paragraphs together (PLAY-04).
    expect(ready?.card?.draft.startsWith('Hi {first name},')).toBe(true);
    expect(onceProps(seed('waitlist-ready'), tap, c)).toBeUndefined();
    expect(isOnce('waitlist')).toBe(false);
  });

  it('after the investor update went, says when, to whom and what it took; nobody, no card', () => {
    const sent = onceProps(seed('once-investor-sent'), tap, c);
    expect(sent?.card?.people).toBe('Priya Nair');
    expect(sent?.card?.time).toMatch(/^sent [A-Z][a-z]{2} \d+$/);
    expect([sent?.card?.checks, sent?.card?.balance, sent?.card?.primaryLabel]).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
    expect(sent?.card?.secondaryLabel).toBe('Read what went');
    const nobody = onceProps(seed('once-investor-nobody'), tap, c);
    expect([nobody?.card, nobody?.people]).toEqual([undefined, undefined]);
    expect(nobody?.primary?.label).toBe('Open your people');
    // Its revenue in whole dollars, and the sheet's one line in place of four sentences.
    const sheet = onceProps(seed('once-investor-sheet'), tap, c);
    expect(sheet?.numbers?.rows.find((r) => r.id === 'revenue')?.value).toBe('$1,230');
    expect(sheet?.sheet?.summary).toBe('Priya Nair · from maya@ · at most $0.01 · checks pass');
  });
});

describe('the nudges (C-037)', () => {
  it('the trial nudge takes over the older trial flow, and a week on says who paid', () => {
    const trial = seed('nudge-trial');
    expect(likeFlow(trial)?.id).toBe('trial');
    const on = seed('nudge-trial-on');
    expect(on.reaches.playbooks.on['trial-ending']).toBe('on');
    expect(on.reaches.nudges.tookOver).toBe(true);
    expect(on.reaches.flows.list.find((f) => f.id === 'trial')?.status).toBe('off');
    const week = seed('nudge-trial-week');
    expect(week.reaches.playbooks.justOn).toBe(false);
    const p = playbookById('trial-ending');
    if (!p) throw new Error('no trial-ending');
    const props = nudgeOf(week, p, c, tap);
    expect(props.numbers?.line).toBe('9 trials ended · 3 paid · 14 emails · 1 replied');
    expect(props.series?.takeover).toContain('which is off now');
    expect(props.series?.told?.text).toBe('5 people didn’t pay after both emails');
    expect(props.series?.told?.action).toBe('See who');
    props.series?.told?.onPress?.();
    // Turned off after its week: the week's numbers and who didn't pay stay, never "nothing sent".
    const off = nudgeOf(seed('nudge-trial-off'), p, c, tap);
    expect(off.numbers?.line).toBe('9 trials ended · 3 paid · 14 emails · 1 replied');
    expect(off.series?.told?.text).toBe('5 people didn’t pay after both emails');
    // Just on, before a week: the frame's own numbers, and nobody told about yet.
    const justOn = nudgeOf(seed('nudge-trial-on'), p, c, tap);
    expect([justOn.numbers, justOn.series?.told]).toEqual([undefined, undefined]);
  });

  it('the onboarding nudge waits for her app’s event, then turns on', () => {
    const waiting = seed('nudge-onboarding');
    expect(nudgeNeed(waiting, 'onboarding')).toBe('event');
    expect(play(waiting, { type: 'nudge-on' })).toEqual(waiting);
    const ready = seed('nudge-onboarding-ready');
    expect(nudgeNeed(ready, 'onboarding')).toBeUndefined();
    expect(seed('nudge-onboarding-week').reaches.playbooks.on.onboarding).toBe('on');
    expect(isNudge('waitlist')).toBe(false);
    const check = playbookById('welcome');
    if (!check) throw new Error('no welcome');
    expect(nudgeOf(ready, check, c, tap)).toEqual({});
  });

  it('waits on a pause or an empty balance; only the Owner adds money', () => {
    const p = playbookById('trial-ending');
    if (!p) throw new Error('no trial-ending');
    const paused = nudgeOf(play(seed('nudge-trial-on'), { type: 'send-bounces' }), p, c, tap);
    expect(paused.series?.short?.title).toBe('Sending is paused');
    const empty = nudgeOf(seed('nudge-trial-empty'), p, c, tap);
    expect(empty.series?.short?.action?.label).toBe('Add money');
    const sam = nudgeOf(seed('nudge-trial-teammate'), p, c, tap);
    expect(sam.series?.short?.action).toBeUndefined();
    expect(sam.series?.short?.only).toBe('Only Maya adds money.');
  });
});

describe('the founders’ states and journeys', () => {
  it('every state seeds, and its actions are the founders’', () => {
    for (const s of founderStates) expect(seed(s.key).signedIn, s.key).toBe(true);
    expect(isFounders({ type: 'waitlist-on' } as Action)).toBe(true);
    expect(isFounders({ type: 'go' })).toBe(false);
  });

  it('each journey lands on the screen its step names', () => {
    for (const j of founderJourneys) {
      let page = seed(j.base);
      j.steps.forEach((step, i) => {
        page = step.actions.reduce(reduce, page);
        expect(page.screen, `${j.key} step ${i + 1}`).toBe(step.screen);
      });
    }
  });
});
