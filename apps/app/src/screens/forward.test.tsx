import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { forwarded } from '../../../../prototype/data/forward.ts';
import { ForwardScreen, forwardedRow } from '../../../../prototype/forward-screen.tsx';
import { noForward, reduceForward } from '../../../../prototype/forward-store.ts';
import { journeys } from '../../../../prototype/journeys.ts';
import { LinesScreen } from '../../../../prototype/lines-screens.tsx';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const tap = (words: string) => fireEvent.click(screen.getByText(words));
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);
const at = (page: Page, dispatch = vi.fn(), net?: 'offline') =>
  show(<ForwardScreen page={page} dispatch={dispatch} c={commonFor(net)} />);

describe('keep using Gmail or Outlook, on screen (C-099)', () => {
  it('asks where the mail is now, and never for a password', () => {
    const dispatch = vi.fn();
    at(seed('forward-pick'), dispatch);
    for (const p of ['Gmail', 'Google Workspace', 'Outlook', 'Microsoft 365', 'Another provider'])
      expect(screen.getByText(p)).toBeTruthy();
    expect(screen.getByText(/No password is asked for or kept/)).toBeTruthy();
    expect(screen.queryByLabelText(/password/i)).toBeNull();
    tap('Gmail');
    expect(dispatch).toHaveBeenCalledWith({ type: 'forward-provider', provider: 'gmail' });
  });

  it('gives Gmail’s three steps, waits for its email, then shows the code to copy', () => {
    const first = at(seed('forward-steps'));
    expect(screen.getByText("Open Gmail's forwarding settings")).toBeTruthy();
    expect(screen.getByRole('button', { name: /Open settings/ })).toBeTruthy();
    expect(screen.getByText('Add your Reach address')).toBeTruthy();
    expect(screen.getByText('lumen-notes@')).toBeTruthy();
    expect(screen.getByText('send.reach.example')).toBeTruthy();
    expect(screen.getByText("Waiting for Gmail's email")).toBeTruthy();
    expect(screen.queryByText(forwarded.code)).toBeNull();
    first.unmount();
    at(seed('forward-code'));
    expect(screen.getByText('612 845 903')).toBeTruthy();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    fireEvent.click(screen.getByRole('button', { name: 'Copy the code' }));
    expect(writeText).toHaveBeenCalledWith(forwarded.code);
    expect(screen.getByText('Copied')).toBeTruthy();
  });

  it('says only how replies go out after the card, naming no other provider', () => {
    at(seed('forward-steps'));
    expect(
      screen.getByText(
        'Your replies go out from your Reach address with your name, and their next reply comes straight to Reach.',
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Outlook rule/)).toBeNull();
    const own = play(
      seed('forward-steps'),
      { type: 'forward-provider', provider: 'workspace' },
      { type: 'forward-from', from: 'maya@lumennotes.example' },
    );
    at(own);
    expect(screen.getByText('Your replies go out as maya@lumennotes.example.')).toBeTruthy();
  });

  it('takes her address, opens the settings, and goes back to the providers', () => {
    const dispatch = vi.fn();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    at(seed('forward-steps'), dispatch);
    fireEvent.change(screen.getByDisplayValue(forwarded.from), {
      target: { value: 'maya@gmail.example' },
    });
    expect(dispatch).toHaveBeenCalledWith({ type: 'forward-from', from: 'maya@gmail.example' });
    tap('Open settings');
    expect(open).toHaveBeenCalledTimes(1);
    // A task's step back is a word in its foot; Close keeps the bar (PC-04).
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'forward-provider', provider: null });
    open.mockRestore();
  });

  it('says a test too early hasn’t come back, then that forwarding works, and keeps the line', () => {
    const dispatch = vi.fn();
    const early = play(seed('forward-steps'), { type: 'forward-test' });
    const first = at(early, dispatch);
    expect(screen.getByText("The test hasn't come back")).toBeTruthy();
    expect(screen.getByText(/finish step 3/)).toBeTruthy();
    tap('Send it again');
    expect(dispatch).toHaveBeenCalledWith({ type: 'forward-test' });
    first.unmount();
    at(seed('forward-works'), dispatch);
    expect(screen.getByText('Forwarding works')).toBeTruthy();
    // "Done" keeps it: Reach's word "line" stays out of what she reads (START-20).
    tap('Done');
    expect(dispatch).toHaveBeenCalledWith({ type: 'forward-keep' });
  });

  it('tells Microsoft 365 an admin may need to allow it, and has no link for another provider', () => {
    const m365 = play(seed('forward-pick'), { type: 'forward-provider', provider: 'm365' });
    const first = at(m365);
    expect(screen.getByText('Your admin may need to allow it')).toBeTruthy();
    expect(screen.getByText('Save')).toBeTruthy();
    first.unmount();
    at(play(seed('forward-pick'), { type: 'forward-provider', provider: 'other' }));
    expect(screen.getByText("Open your mailbox's forwarding settings")).toBeTruthy();
    expect(screen.queryByText('Open settings')).toBeNull();
    expect(screen.getByText('Confirm, if it asks')).toBeTruthy();
  });

  it('says it in Spanish', () => {
    show(
      <ForwardScreen
        page={seed('forward-pick')}
        dispatch={vi.fn()}
        c={commonFor(undefined, 'es')}
      />,
      'es',
    );
    expect(screen.getByText('Sigue usando Gmail u Outlook')).toBeTruthy();
    expect(screen.getByText('Otro proveedor')).toBeTruthy();
  });
});

describe('a kept line, opened again (C-099)', () => {
  it('says it works in one line, folds the steps, and offers Done and a way to stop', () => {
    const dispatch = vi.fn();
    const open = vi.spyOn(window, 'open').mockReturnValue(null);
    at(play(seed('forward-kept'), { type: 'lines-open', id: 'forwarded' }), dispatch);
    expect(screen.getByText(`Forwarding from ${forwarded.from} works`)).toBeTruthy();
    expect(screen.getByText('New mail to it lands in your inbox here.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
    // The steps are done: no field, no settings to open, no test to send.
    expect(screen.queryByDisplayValue(forwarded.from)).toBeNull();
    expect(screen.queryByText('Open settings')).toBeNull();
    expect(screen.queryByText('Send a test email')).toBeNull();
    // Stopping happens at Gmail: the way to stop opens its settings.
    tap('Stop forwarding');
    expect(open).toHaveBeenCalledTimes(1);
    tap('Done');
    open.mockRestore();
  });

  it('says how to stop where there is no settings link', () => {
    const other = play(
      seed('forward-pick'),
      { type: 'forward-provider', provider: 'other' },
      { type: 'forward-from', from: forwarded.from },
    );
    show(
      <ForwardScreen
        page={{ ...other, forward: { ...other.forward, kept: true } }}
        dispatch={vi.fn()}
        c={commonFor()}
      />,
    );
    expect(screen.queryByText('Stop forwarding')).toBeNull();
    expect(
      screen.getByText('To stop, turn forwarding off in Another provider’s settings.'),
    ).toBeTruthy();
  });

  it('keeps the mailbox and provider it was tested with', () => {
    const kept = seed('forward-kept').forward;
    expect(reduceForward(kept, { type: 'forward-from', from: 'other@gmail.example' }, false)).toBe(
      kept,
    );
    expect(reduceForward(kept, { type: 'forward-provider', provider: null }, false)).toBe(kept);
  });
});

describe('forwarding in the store (C-099)', () => {
  it('comes back only once Gmail is confirmed, and Outlook needs no code', () => {
    const gmail = reduceForward(
      { ...noForward, provider: 'gmail', from: forwarded.from },
      { type: 'forward-test' },
      false,
    );
    expect(gmail.test).toBe('missing');
    const confirmed = reduceForward(gmail, { type: 'forward-confirmation' }, false);
    expect(reduceForward(confirmed, { type: 'forward-test' }, false).test).toBe('arrived');
    const outlook = { ...noForward, provider: 'outlook' as const, from: 'maya@outlook.example' };
    expect(reduceForward(outlook, { type: 'forward-confirmation' }, false)).toBe(outlook);
    expect(reduceForward(outlook, { type: 'forward-test' }, false).test).toBe('arrived');
  });

  it('sends no test without an address or offline, and keeps a line only once the test is back', () => {
    const none = { ...noForward, provider: 'outlook' as const, from: 'not an address' };
    expect(reduceForward(none, { type: 'forward-test' }, false)).toBe(none);
    const ok = { ...none, from: 'maya@outlook.example' };
    expect(reduceForward(ok, { type: 'forward-test' }, true)).toBe(ok);
    expect(reduceForward(ok, { type: 'forward-keep' }, false).kept).toBe(false);
    const back = { ...ok, test: 'arrived' as const };
    expect(reduceForward(back, { type: 'forward-keep' }, true).kept).toBe(false);
    expect(reduceForward(back, { type: 'forward-keep' }, false).kept).toBe(true);
    const changed = reduceForward(back, { type: 'forward-provider', provider: null }, false);
    expect(changed).toEqual({ ...noForward, from: ok.from });
  });

  it('asks which on Lines, and shows the kept line, which opens its steps again', () => {
    const dispatch = vi.fn();
    const first = show(
      <LinesScreen page={seed('lines-several')} dispatch={dispatch} c={commonFor()} />,
    );
    tap('Add an address');
    expect(dispatch).toHaveBeenCalledWith({ type: 'lines-choose', open: true });
    first.unmount();
    const sheet = show(
      <LinesScreen
        page={play(seed('lines-several'), { type: 'lines-choose', open: true })}
        dispatch={dispatch}
        c={commonFor()}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(dispatch).toHaveBeenCalledWith({ type: 'lines-choose', open: false });
    sheet.unmount();
    const kept = seed('forward-kept');
    expect(kept.screen).toBe('lines');
    show(<LinesScreen page={kept} dispatch={dispatch} c={commonFor()} />);
    expect(screen.getByText(forwarded.from)).toBeTruthy();
    expect(screen.getByText('Forwarded from Gmail')).toBeTruthy();
    expect(forwardedRow(kept, commonFor())[0]?.owner?.kind).toBe('you');
    expect(play(kept, { type: 'lines-open', id: 'forwarded' }).screen).toBe('lines-forward');
  });

  it('plays the journey from Lines to the line kept', () => {
    const j = journeys.find((x) => x.key === 'j-keep-gmail');
    if (!j) throw new Error('the journey is there');
    let page = seed(j.base);
    for (const step of j.steps) {
      page = play(page, ...step.actions);
      expect(page.screen).toBe(step.screen);
    }
    expect(page.forward.kept).toBe(true);
    expect(page.lines.choosing).toBe(false);
  });
});
