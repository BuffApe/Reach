import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { elsewhere, receiveRecord } from '../../../../prototype/data/domain-receive.ts';
import {
  splitDomains,
  splitKept,
  splitRoutes,
  TEST_LOCAL,
} from '../../../../prototype/data/split-delivery.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { splitScenes } from '../../../../prototype/scenes-split.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { seedSplit, splitStates } from '../../../../prototype/seeds-split.ts';
import { splitAddresses } from '../../../../prototype/split-screen.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { DomainView, type DomainViewProps } from './DomainView.tsx';
import { type SplitFamily, type SplitProps, splitKeeping } from './SplitDelivery.tsx';
import { SizeProvider } from './size.tsx';
import { fixStep, freeStepOf, routeText, STEPS, testStepOf } from './split-steps.ts';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

function scene(key: string): DomainViewProps {
  const found = splitScenes.find((s) => s.key === key);
  if (!found) throw new Error(`no scene ${key}`);
  return found.props as unknown as DomainViewProps;
}

/** A scene with its split part changed: a spy, or another state. */
function withSplit(key: string, change: Partial<SplitProps>): DomainViewProps {
  const p = scene(key);
  const receive = p.receive;
  const split = receive?.split;
  if (!receive || !split) throw new Error('no split');
  return { ...p, receive: { ...receive, split: { ...split, ...change } } };
}

const button = (name: string) => screen.getByRole('button', { name });
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const ready = () => seed('domain-ready');
const name = (domain: string): Action => ({ type: 'domain-name', name: domain });
const start: Action = { type: 'domain-split-start' };
const send: Action = { type: 'domain-split-send' };
const look: Action = { type: 'domain-split-look' };
const freed: Action = { type: 'domain-split-freed' };
const step = (n: number): Action => ({ type: 'domain-split-step', step: n });
const nameOf = (id: string) => splitDomains.find((d) => d.id === id)?.name ?? '';
const FAMILIES: readonly SplitFamily[] = ['google', 'microsoft', 'zoho'];

describe('keeping a provider for some inboxes (C-117): the order that never bounces', () => {
  it('puts the route first and freeing up last, for every provider', () => {
    for (const f of FAMILIES) {
      expect(STEPS[f][0]).toBe('host');
      expect(STEPS[f].at(-1)).toBe('free');
      expect(freeStepOf(f)).toBe(testStepOf(f) + 1);
    }
    // Microsoft: the connector, a rule to it, then Internal relay, before the test.
    expect(STEPS.microsoft).toEqual(['host', 'route', 'relay', 'free']);
  });

  it('opens the fix where it is: the host for a lost test, what passes mail on for one sent back', () => {
    expect(fixStep('google', 'silent')).toBe(0);
    expect(fixStep('google', 'returned')).toBe(1);
    expect(fixStep('zoho', 'returned')).toBe(1);
    expect(fixStep('microsoft', 'returned')).toBe(2);
  });

  it('names only the addresses that come here and the test address in the route', () => {
    const test = `${TEST_LOCAL}@lumenhq.example`;
    expect(routeText('google', ['hello@', 'support@'], test)).toBe(
      '^(hello|support|reach-test-4821)@lumenhq\\.example$',
    );
    expect(routeText('zoho', ['hello@'], test)).toBe(
      'hello@lumenhq.example, reach-test-4821@lumenhq.example',
    );
    // A dot in an address is matched as a dot, never as any letter.
    expect(routeText('microsoft', ['first.last@'], test)).toContain('first\\.last|');
  });

  it('never opens freeing up before the test came through, on any path', () => {
    const paths: Record<SplitFamily, Action[]> = {
      google: [start, step(9), send, look, step(9), send, look],
      microsoft: [start, step(9), send, look, look, step(9), send, look, send, look],
      zoho: [start, step(9), send, look, look, send, look],
    };
    for (const f of FAMILIES) {
      let page = play(ready(), name(f === 'google' ? elsewhere.name : nameOf(f)));
      for (const a of paths[f]) {
        page = play(page, a);
        const s = page.domain.split;
        if (s.status !== 'free') expect(s.open).not.toBe(freeStepOf(f));
      }
      expect(page.domain.split).toMatchObject({ status: 'free', open: freeStepOf(f) });
    }
  });
});

describe('keeping a provider for some inboxes (C-117): the model', () => {
  it('is picked first for a domain whose mail is at a provider, and never for a new one', () => {
    expect(play(ready(), name(elsewhere.name)).domain.split.chosen).toBe(true);
    expect(play(ready(), name('brandnew.example')).domain.split.chosen).toBe(false);
    const other = play(ready(), name(elsewhere.name), {
      type: 'domain-receive-way',
      way: 'subdomain',
    });
    expect(other.domain.split.chosen).toBe(false);
    expect(play(other, { type: 'domain-split-pick' }).domain.split.chosen).toBe(true);
  });

  it('keeps each member’s own inbox at the provider until she says otherwise', () => {
    const page = play(ready(), name(elsewhere.name));
    const kept = splitAddresses(page).filter((a) => a.kept);
    expect(kept.every((a) => a.face && a.owner)).toBe(true);
    // A shared address has no owner: the view says Shared in her language.
    expect(splitAddresses(page).find((a) => a.address === 'hello@')?.owner).toBeUndefined();
    const ticked = play(page, { type: 'domain-split-kept', kept: ['hello@'] });
    expect(
      splitAddresses(ticked)
        .filter((a) => a.kept)
        .map((a) => a.address),
    ).toEqual(['hello@']);
    // Once the steps are asked for, the ticks hold.
    const started = play(ticked, start, { type: 'domain-split-kept', kept: [] });
    expect(started.domain.split.kept).toEqual(['hello@']);
  });

  it('opens one step at a time, and changes none of the domain’s records', () => {
    const page = play(ready(), name(elsewhere.name), start);
    expect(page.domain.split).toMatchObject({ status: 'steps', open: 0 });
    expect(play(page, step(-3)).domain.split.open).toBe(0);
    expect(page.domain.receive.status).toBe('off');
    // Not under way, a step doesn't open.
    expect(play(ready(), name(elsewhere.name), step(1)).domain.split.open).toBe(0);
  });

  it('Google sends the first test back, opens its route, and the next one frees them up', () => {
    const sent = play(ready(), name(elsewhere.name), start, step(1), send);
    expect(sent.domain.split).toMatchObject({ status: 'waiting', open: null, tests: 1 });
    const failed = play(sent, look);
    expect(failed.domain.split).toMatchObject({ status: 'failed', why: 'returned', open: 1 });
    const came = play(failed, send, look);
    expect(came.domain.split).toMatchObject({ status: 'free', open: 2, why: undefined });
    // A test can't go again from there; freed up, it works.
    expect(play(came, send).domain.split.status).toBe('free');
    expect(play(came, freed).domain.split).toMatchObject({ status: 'on', open: null });
    expect(play(sent, freed).domain.split.status).toBe('waiting');
  });

  it('Microsoft: not here yet inside the hour, then lost, then sent back while Authoritative', () => {
    const sent = play(ready(), name(nameOf('microsoft')), start, send);
    const yet = play(sent, look);
    expect(yet.domain.split).toMatchObject({ status: 'waiting', looked: true });
    const lost = play(yet, look);
    expect(lost.domain.split).toMatchObject({ status: 'failed', why: 'silent', open: 0 });
    const back = play(lost, send, look);
    expect(back.domain.split).toMatchObject({ status: 'failed', why: 'returned', open: 2 });
    expect(play(back, send, look).domain.split).toMatchObject({ status: 'free', open: 3 });
  });

  it('Zoho: lost first, then it comes through', () => {
    const lost = play(ready(), name(nameOf('zoho')), start, send, look, look);
    expect(lost.domain.split).toMatchObject({ status: 'failed', why: 'silent', open: 0 });
    expect(play(lost, send, look).domain.split.status).toBe('free');
  });

  it('the test mail waits for sending to be ready: Reach takes mail only for a domain it found', () => {
    const page = play(ready(), name(elsewhere.name), start);
    const notReady = { ...page, domain: { ...page.domain, status: 'records' as const } };
    expect(play(notReady, send).domain.split.status).toBe('steps');
  });

  it('the page’s Check looks for a test mail that is out, with the records', () => {
    const sent = play(ready(), name(elsewhere.name), start, send);
    expect(play(sent, { type: 'domain-check' }).domain.split.status).toBe('failed');
    expect(play(ready(), name(elsewhere.name), look).domain.split.status).toBe('off');
  });

  it('Change before the test goes back to the choices; after it, says to put them back first', () => {
    const steps = play(ready(), name(elsewhere.name), start, step(1));
    const back = play(steps, { type: 'domain-split-change' }).domain.split;
    expect(back).toMatchObject({ status: 'off', chosen: true, open: 0 });
    const free = seedSplit('split-delivery-free', ready());
    const asked = play(free, { type: 'domain-split-change' });
    expect(asked.domain.split).toMatchObject({ status: 'free', undo: true });
    expect(play(asked, { type: 'domain-split-undo', open: false }).domain.split.undo).toBe(false);
    expect(play(asked, { type: 'domain-split-removed' }).domain.split.status).toBe('off');
    // Nothing under way: Change does nothing.
    expect(
      play(ready(), name(elsewhere.name), { type: 'domain-split-change' }).domain.split,
    ).toEqual(play(ready(), name(elsewhere.name)).domain.split);
  });

  it('Undo opens only once the test came through, and "I’ve undone it" only once it is open', () => {
    const steps = play(ready(), name(elsewhere.name), start);
    expect(play(steps, { type: 'domain-split-undo', open: true }).domain.split.undo).toBe(false);
    const on = seedSplit('split-delivery-on', ready());
    expect(play(on, { type: 'domain-split-removed' }).domain.split.status).toBe('on');
    const undoing = play(on, { type: 'domain-split-undo', open: true });
    expect(undoing.domain.split.undo).toBe(true);
    expect(play(undoing, { type: 'domain-split-removed' }).domain.split).toMatchObject({
      status: 'off',
      undo: false,
      tests: 0,
    });
  });

  it('seeds each named state from the real actions', () => {
    const at = (key: (typeof splitStates)[number]['key']) => seedSplit(key, ready()).domain.split;
    expect(at('split-delivery')).toMatchObject({ chosen: true, status: 'off' });
    expect(at('split-delivery-steps')).toMatchObject({ status: 'steps', open: 1 });
    expect(at('split-delivery-waiting').status).toBe('waiting');
    expect(at('split-delivery-failed')).toMatchObject({ status: 'failed', why: 'returned' });
    expect(at('split-delivery-free')).toMatchObject({ status: 'free', open: 2 });
    expect(at('split-delivery-on').status).toBe('on');
    expect(at('split-delivery-microsoft')).toMatchObject({ status: 'steps', open: 2 });
    expect(at('split-delivery-microsoft-failed').why).toBe('silent');
    expect(at('split-delivery-microsoft-returned')).toMatchObject({ why: 'returned', open: 2 });
    expect(at('split-delivery-zoho')).toMatchObject({ status: 'steps', open: 1 });
    expect(at('split-delivery-zoho-failed')).toMatchObject({ why: 'silent', open: 0 });
    expect(splitStates).toHaveLength(11);
  });

  it('its journey replays to the route working, freeing up only after the test', () => {
    const j = journeys.find((x) => x.key === 'j-keep-google');
    if (!j) throw new Error('no journey');
    let page = seed(j.base);
    for (const s of j.steps) {
      page = play(page, ...(s.actions ?? []));
      const split = page.domain.split;
      if (split.status !== 'free') expect(split.open).not.toBe(freeStepOf('google'));
    }
    expect(page.screen).toBe('domain');
    expect(page.domain.split.status).toBe('on');
  });
});

describe('keeping a provider for some inboxes (C-117): the data model', () => {
  it('a route row per domain names its host, what she pasted, and the test address', () => {
    for (const r of splitRoutes) {
      expect(r.id).toBeTruthy();
      expect(r.host).toBe(receiveRecord(r.domain).value);
      expect(r.route).toBe(routeText(r.family, ['hello@', 'support@'], r.test));
      expect(r.test).toBe(`${TEST_LOCAL}@${r.domain}`);
      // Made up and fixed: no clock dates.
      expect(Number.isNaN(Date.parse(r.since))).toBe(false);
    }
    expect(new Set(splitRoutes.map((r) => r.family))).toEqual(new Set(FAMILIES));
  });

  it('a kept row for each address that stays, the default J10 ticks', () => {
    const team = scene('split-delivery').receive?.split?.addresses ?? [];
    const kept = team.filter((a) => a.kept).map((a) => a.address);
    expect(splitKept.map((k) => k.address)).toEqual(kept);
    // Each kept row is a member's own: the default ticks.
    expect(team.filter((a) => a.face).map((a) => a.address)).toEqual(kept);
    expect(splitKept.every((k) => k.id && k.domain === elsewhere.name)).toBe(true);
  });
});

describe('keeping a provider for some inboxes (C-117): before setup', () => {
  it('folds sending to one line, and See the records in its head opens it', () => {
    show(<DomainView {...scene('split-delivery')} />);
    expect(screen.getByText(en['app.domain.sendReady'])).toBeTruthy();
    // The card keeps its head, with See the records in it, so the address has the whole width.
    expect(screen.getByText(en['app.domain.title'])).toBeTruthy();
    // What sending's records do is said only while they wait.
    expect(screen.queryByText(en['app.domain.why'])).toBeNull();
    fireEvent.click(screen.getByRole('link', { name: en['app.split.records'] }));
    expect(screen.queryByRole('link', { name: en['app.split.records'] })).toBeNull();
  });

  it('leads each address with whose it is, says what keeping means, and draws the map', () => {
    const onKept = vi.fn();
    show(<DomainView {...withSplit('split-delivery', { onKept })} />);
    // Shared is a word in her language, never data.
    expect(screen.getAllByText(en['app.split.shared'])).toHaveLength(2);
    expect(
      screen.getByText(
        "Mail to maya@ and sam@ stays at Google Workspace and won't show here. Replies to what you send from them go there too.",
      ),
    ).toBeTruthy();
    expect(screen.getByText('hello@ and support@')).toBeTruthy();
    expect(screen.getByText(en['app.split.map.reach'])).toBeTruthy();
    expect(screen.getByText('maya@, sam@ and the rest')).toBeTruthy();
    // How mail really comes, under this way.
    expect(
      screen.getByText(/passes mail for the addresses you bring here on to Reach/),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox', { name: 'hello@ stays at Google Workspace' }));
    expect(onKept).toHaveBeenCalledWith('hello@', true);
  });

  it('Show me the steps is the page’s primary, and needs an address to bring here', () => {
    const onStart = vi.fn();
    const { unmount } = show(<DomainView {...withSplit('split-delivery', { onStart })} />);
    fireEvent.click(button(en['app.split.start']));
    expect(onStart).toHaveBeenCalled();
    unmount();
    const all = scene('split-delivery').receive?.split?.addresses ?? [];
    show(
      <DomainView
        {...withSplit('split-delivery', { addresses: all.map((a) => ({ ...a, kept: true })) })}
      />,
    );
    expect(button(en['app.split.start']).getAttribute('aria-disabled')).toBe('true');
    expect(screen.getByText('maya@, sam@, hello@, support@ and the rest')).toBeTruthy();
  });

  it('with no address kept, the map says any other address stays there', () => {
    const all = scene('split-delivery').receive?.split?.addresses ?? [];
    show(
      <DomainView
        {...withSplit('split-delivery', { addresses: all.map((a) => ({ ...a, kept: false })) })}
      />,
    );
    expect(screen.getByText(en['app.domain.receive.anyOther'])).toBeTruthy();
  });

  it('while sending isn’t ready, Show me the steps stays in the card', () => {
    const p = withSplit('split-delivery-sending', { state: 'off' });
    show(<DomainView {...p} />);
    expect(screen.getByText(en['app.split.start'])).toBeTruthy();
    expect(screen.getByText(en['app.domain.check'])).toBeTruthy();
  });
});

describe('keeping a provider for some inboxes (C-117): the steps', () => {
  it('step 1 has the host to copy, Next step as the primary, and freeing up locked', () => {
    const onStep = vi.fn();
    show(<DomainView {...withSplit('split-delivery-steps', { onStep })} />);
    expect(button(en['app.split.copyHost'])).toBeTruthy();
    expect(
      screen.getByText(
        'Until the last step, hello@ and support@ keep getting their mail at Google Workspace.',
      ),
    ).toBeTruthy();
    expect(button('Open step 2: Send hello@ and support@ to Reach')).toBeTruthy();
    const locked = button('Step 3: Free up hello@ and support@, after the test mail');
    expect(locked.getAttribute('aria-disabled')).toBe('true');
    fireEvent.click(button(en['app.split.next']));
    expect(onStep).toHaveBeenCalledWith(1);
    fireEvent.click(button('Open step 2: Send hello@ and support@ to Reach'));
    expect(onStep).toHaveBeenCalledWith(1);
  });

  it('with no step open, every step is a row and none is passed yet', () => {
    show(<DomainView {...withSplit('split-delivery-steps', { open: null })} />);
    expect(button('Open step 1: Add Reach as a mail server')).toBeTruthy();
  });

  it('step 2 has the route to copy, and the test mail is the primary', () => {
    const onSend = vi.fn();
    show(<DomainView {...withSplit('split-delivery-steps-route', { onSend })} />);
    expect(screen.getByText('^(hello|support|reach-test-4821)@lumenhq\\.example$')).toBeTruthy();
    expect(button(en['app.split.copyPattern'])).toBeTruthy();
    expect(screen.getByText(en['app.split.then'])).toBeTruthy();
    fireEvent.click(button(en['app.split.send']));
    expect(onSend).toHaveBeenCalled();
    expect(
      screen.getByText('To undo, delete the Reach setting in Gmail › Routing, and the Reach host.'),
    ).toBeTruthy();
  });

  it('waiting: the test address on one line, and Check again', () => {
    const onLook = vi.fn();
    show(<DomainView {...withSplit('split-delivery-waiting', { onLook })} />);
    expect(screen.getByText(/reach‑test‑4821@lumenhq\.example/)).toBeTruthy();
    fireEvent.click(button(en['app.split.look']));
    expect(onLook).toHaveBeenCalled();
  });

  it('a failed test names the step with the fix, and asks for another', () => {
    show(<DomainView {...scene('split-delivery-failed')} />);
    expect(screen.getByText(en['app.split.failed.title'])).toBeTruthy();
    expect(screen.getByText(/The fix is in step 2\./)).toBeTruthy();
    expect(screen.getByText(en['app.split.fix.google.returned'])).toBeTruthy();
    expect(button(en['app.split.sendAgain'])).toBeTruthy();
  });

  it('once it came through, the last step frees them up, and the primary says so', () => {
    const onFreed = vi.fn();
    const onChange = vi.fn();
    show(<DomainView {...withSplit('split-delivery-free', { onFreed, onChange })} />);
    expect(screen.getByText('The test mail came through Google Workspace')).toBeTruthy();
    expect(screen.getByText(/Mail to them comes here as soon as you do\./)).toBeTruthy();
    // Removing an inbox at the provider deletes its mail: said before she does it.
    expect(
      screen.getByText(
        /If one is an inbox, removing it deletes the mail in it, so export that mail first\./,
      ),
    ).toBeTruthy();
    fireEvent.click(button("I've freed them up"));
    expect(onFreed).toHaveBeenCalled();
    fireEvent.click(button(en['app.domain.receive.change']));
    expect(onChange).toHaveBeenCalled();
  });

  it('Change before freeing up says only what to remove, with I’ve undone it as the primary', () => {
    const onRemoved = vi.fn();
    const onUndo = vi.fn();
    show(<DomainView {...withSplit('split-delivery-free-change', { onRemoved, onUndo })} />);
    // Nothing is freed yet, so there is nothing to put back: only what she did at the provider.
    expect(
      screen.getByText('To undo, delete the Reach setting in Gmail › Routing, and the Reach host.'),
    ).toBeTruthy();
    expect(screen.queryByText(/If you've freed up/)).toBeNull();
    // One answer at a time: the freeing-up primary is gone while Change is open.
    expect(screen.queryByRole('button', { name: "I've freed them up" })).toBeNull();
    expect(screen.getAllByRole('button', { name: en['app.split.removed'] })).toHaveLength(1);
    fireEvent.click(button(en['app.split.removed']));
    expect(onRemoved).toHaveBeenCalled();
    fireEvent.click(button(en['app.split.keep']));
    expect(onUndo).toHaveBeenCalledWith(false);
  });

  it('while sending isn’t ready, the test mail waits, and Next step sits in the step', () => {
    show(<DomainView {...scene('split-delivery-sending')} />);
    expect(screen.getByText(en['app.split.held'])).toBeTruthy();
    expect(screen.queryByText(en['app.split.send'])).toBeNull();
    expect(button(en['app.domain.check'])).toBeTruthy();
  });

  it('while sending isn’t ready, an earlier step has its own Next step', () => {
    const onStep = vi.fn();
    show(<DomainView {...withSplit('split-delivery-sending', { open: 0, onStep })} />);
    fireEvent.click(button(en['app.split.next']));
    expect(onStep).toHaveBeenCalledWith(1);
  });

  it('Microsoft: the connector, then a rule, then Internal relay; lost and sent back', () => {
    const { unmount } = show(<DomainView {...scene('split-delivery-microsoft-rule')} />);
    expect(screen.getByText('Send hello@ and support@ to it')).toBeTruthy();
    // The rule moves their mail as soon as it is saved, so "until the last step" isn't said here.
    expect(
      screen.getByText(
        'Mail to hello@ and support@ comes to Reach as soon as you save the rule in step 2. Add the connector first, then send the test right after.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Until the last step/)).toBeNull();
    expect(screen.getByText('^(hello|support|reach-test-4821)@lumenco\\.example$')).toBeTruthy();
    expect(
      screen.getByText(
        'To undo, set lumenco.example back to Authoritative, then delete the Reach rule and connector.',
      ),
    ).toBeTruthy();
    unmount();
    const lost = show(<DomainView {...scene('split-delivery-microsoft-failed')} />);
    expect(
      screen.getByText(/so the host is likely mistyped\. The fix is in step 1\./),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "The connector's smart host must be exactly this one, and the connector turned on. Until it is, mail to hello@ and support@ doesn't come through.",
      ),
    ).toBeTruthy();
    lost.unmount();
    show(<DomainView {...scene('split-delivery-microsoft-returned')} />);
    expect(screen.getByText(/If lumenco\.example is on Internal relay already/)).toBeTruthy();
    expect(screen.getByText('Let Microsoft pass them on')).toBeTruthy();
  });

  it('Microsoft: freeing up says the rule already brings their mail, and that an inbox’s mail goes', () => {
    show(
      <DomainView {...withSplit('split-delivery-microsoft-rule', { state: 'free', open: 3 })} />,
    );
    expect(
      screen.getByText(
        'Mail to hello@ and support@ already comes here, by the rule in step 2. You can now remove them at Microsoft 365: if one is an inbox, removing it deletes the mail in it, so export that mail first.',
      ),
    ).toBeTruthy();
  });

  it('Zoho: only these addresses, not here yet, lost, and working', () => {
    const { unmount } = show(<DomainView {...scene('split-delivery-zoho-route')} />);
    expect(button(en['app.split.copyList'])).toBeTruthy();
    expect(screen.getByText(en['app.split.undoLine.zoho'])).toBeTruthy();
    unmount();
    const yet = show(<DomainView {...scene('split-delivery-zoho-waiting')} />);
    expect(screen.getByText(/It isn't here yet\./)).toBeTruthy();
    yet.unmount();
    const lost = show(<DomainView {...scene('split-delivery-zoho-failed')} />);
    expect(screen.getByText(en['app.split.fix.zoho.silent'])).toBeTruthy();
    lost.unmount();
    show(<DomainView {...withSplit('split-delivery-zoho-on', { undo: true })} />);
    expect(screen.getByText(/Then delete the Reach route in Email routing\./)).toBeTruthy();
  });
});

describe('keeping a provider for some inboxes (C-117): working', () => {
  it('says where each address lands, how to bring another, and Undo', () => {
    const onUndo = vi.fn();
    show(<DomainView {...withSplit('split-delivery-on', { onUndo })} />);
    expect(
      screen.getByText('Mail to hello@ and support@ now comes here from Google Workspace'),
    ).toBeTruthy();
    expect(screen.getByText('maya@, sam@ and the rest')).toBeTruthy();
    expect(screen.getByText(en['app.split.shared'])).toBeTruthy();
    // Any other address stays at the provider: no catch-all here.
    expect(screen.queryByText(en['app.domain.receive.catchAll'])).toBeNull();
    expect(
      screen.getByText(
        'To bring another address here, add it to the route at Google Workspace too.',
      ),
    ).toBeTruthy();
    fireEvent.click(button(en['app.split.undo']));
    expect(onUndo).toHaveBeenCalledWith(true);
    expect(button(en['app.domain.done'])).toBeTruthy();
  });

  it('Undo names the addresses to put back and everything to remove at the provider', () => {
    show(<DomainView {...scene('split-delivery-undo')} />);
    expect(screen.getByText(/add them back at Google Workspace first/)).toBeTruthy();
    expect(
      screen.getByText(/delete the Reach setting in Gmail › Routing, and the Reach host/),
    ).toBeTruthy();
  });

  it('a member’s own address that comes here lands with them, by face', () => {
    show(<DomainView {...scene('split-delivery-on-sam')} />);
    expect(screen.getByText('sam@')).toBeTruthy();
    expect(screen.getByText('Sam')).toBeTruthy();
    expect(screen.getByText('maya@ and the rest')).toBeTruthy();
  });

  it('with no shared address here, the map has no Shared row', () => {
    const all = scene('split-delivery-on').receive?.split?.addresses ?? [];
    // Only Sam's own comes here; a face with no first name reads by the name it has.
    const addresses = all.map((a) =>
      a.address === 'sam@' ? { address: 'sam@', face: a.face, kept: false } : { ...a, kept: true },
    );
    show(<DomainView {...withSplit('split-delivery-on', { addresses })} />);
    expect(screen.getByText('Sam Okafor')).toBeTruthy();
    expect(screen.queryByText(en['app.split.shared'])).toBeNull();
    expect(screen.getByText('maya@, hello@, support@ and the rest')).toBeTruthy();
  });

  it('is the page’s own state only while picked or under way', () => {
    const split = scene('split-delivery').receive?.split;
    if (!split) throw new Error('no split');
    expect(splitKeeping({ ...split, chosen: false, state: 'steps' })).toBe(true);
    expect(splitKeeping({ ...split, chosen: false, state: 'off' })).toBe(false);
    expect(splitKeeping(undefined)).toBe(false);
  });

  it('Microsoft’s undo sets Authoritative back after the addresses are back', () => {
    show(
      <DomainView
        {...withSplit('split-delivery-zoho-on', {
          family: 'microsoft',
          provider: 'Microsoft 365',
          domain: 'lumenco.example',
          undo: true,
        })}
      />,
    );
    expect(screen.getByText(/set lumenco\.example back to Authoritative/)).toBeTruthy();
  });

  it('reads in Spanish, Shared included', () => {
    const { unmount } = show(<DomainView {...scene('split-delivery-waiting')} />, 'es');
    expect(screen.getByText(es['app.split.waiting.title'])).toBeTruthy();
    expect(button(es['app.split.look'])).toBeTruthy();
    unmount();
    show(<DomainView {...scene('split-delivery')} />, 'es');
    expect(screen.getAllByText(es['app.split.shared'])).toHaveLength(2);
    expect(screen.getByText('maya@, sam@ y el resto')).toBeTruthy();
  });

  it('offline, nothing can be pressed', () => {
    show(<DomainView {...scene('split-delivery-offline')} />);
    expect(button(en['app.split.start']).getAttribute('aria-disabled')).toBe('true');
  });
});
