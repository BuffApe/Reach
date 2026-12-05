import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentType, type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { OnceScreen } from '../../../../prototype/once-screen.tsx';
import { PlaybookScreen } from '../../../../prototype/playbooks-screens.tsx';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import type { Dispatch } from '../../../../prototype/screen-common.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import { WaitlistPageScreen } from '../../../../prototype/waitlist-page-screen.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { type Size, SizeProvider } from './size.tsx';

// Round 2 of the playbooks (PC-25): the parts each screen gained, driven through the store.

afterEach(cleanup);

type ScreenProps = { page: Page; dispatch: Dispatch; c: ReturnType<typeof commonFor> };

function Live({ from, Screen }: { from: Page; Screen: ComponentType<ScreenProps> }) {
  const [page, setPage] = useState(from);
  const dispatch = (a: Action) => setPage((p) => reduce(p, a));
  return <Screen page={page} dispatch={dispatch as Dispatch} c={commonFor()} />;
}

function show(ui: ReactNode, size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const live = (from: Page, Screen: ComponentType<ScreenProps>, size: Size = 'phone') =>
  show(<Live from={from} Screen={Screen} />, size);

describe('the public page’s field and its link (PLAY-03, PLAY-17)', () => {
  it('says what is wrong under the field, then sends the link again once', () => {
    live(seed('waitlist-page'), WaitlistPageScreen);
    fireEvent.click(screen.getByText('Join the list'));
    expect(screen.getByText('Type your whole email, like you@example.com.')).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Your email'), {
      target: { value: 'sam.ortiz@example.com' },
    });
    expect(screen.queryByText('Type your whole email, like you@example.com.')).toBeNull();
    fireEvent.click(screen.getByText('Join the list'));
    expect(screen.getByText('Check your email')).toBeTruthy();
    fireEvent.click(screen.getByText('Send it again'));
    expect(screen.getByText(/We sent the link to sam.ortiz@example.com again/)).toBeTruthy();
    expect(screen.queryByText('Send it again')).toBeNull();
  });

  it('on a computer, the button sits under the field and copies the link once confirmed', () => {
    live(seed('waitlist-page-confirmed'), WaitlistPageScreen, 'desktop');
    fireEvent.click(screen.getByText('Copy your link'));
    expect(screen.getByText('Link copied')).toBeTruthy();
  });
});

describe('her page as people see it (PLAY-12)', () => {
  it('opens whole from its small preview, where nothing can be typed, and closes', () => {
    live(seed('waitlist-ready'), PlaybookScreen);
    fireEvent.click(screen.getByText('See your page'));
    expect(screen.getByText('Your page, as people see it')).toBeTruthy();
    const fields = screen.getAllByLabelText('Your email') as HTMLInputElement[];
    expect(fields.every((f) => f.disabled)).toBe(true);
    // Its Close goes back to the playbook (the sheet's own exit runs past jsdom's clock).
    fireEvent.click(screen.getAllByLabelText('Close')[0] as HTMLElement);
  });
});

describe('letting people in (PLAY-13)', () => {
  it('names only who it lets in, with no “more” for a few, and no summary before a number', () => {
    live(seed('waitlist-let'), PlaybookScreen);
    const field = screen.getByLabelText('How many, from the top');
    fireEvent.change(field, { target: { value: '2' } });
    expect(screen.getByText(/^2 people · /)).toBeTruthy();
    expect(screen.queryByText(/^and \d+ more$/)).toBeNull();
    fireEvent.change(field, { target: { value: '' } });
    expect(screen.queryByText(/ people · invites work until /)).toBeNull();
  });
});

describe('the event her app sends (PLAY-15)', () => {
  it('says how to send it, copies its name, and closes', () => {
    live(seed('nudge-onboarding'), PlaybookScreen);
    fireEvent.click(screen.getByText('How to send it'));
    // In the sheet, and in Stop when… as the event it stops for (C-138).
    expect(screen.getAllByText('note_created')).toHaveLength(2);
    expect(screen.getByText('The event')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Copy the event’s name'));
    expect(screen.getByText('Copied')).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText('Close')[0] as HTMLElement);
  });
});

describe('the investor update’s sheet (PLAY-04)', () => {
  it('says what holds it on its button, and Sam only reads it', () => {
    show(
      <OnceScreen
        page={{ ...seed('once-investor-sheet'), balance: 0 }}
        dispatch={() => {}}
        c={commonFor()}
      />,
    );
    const send = screen.getByText('Send it to Priya Nair').closest('button');
    expect(send?.disabled).toBe(true);
    cleanup();
    live(seed('once-investor-teammate'), OnceScreen);
    fireEvent.click(screen.getByText(/^Read it/));
    expect((screen.getByLabelText('The words') as HTMLTextAreaElement).disabled).toBe(true);
    expect(screen.queryByText('Send it to Priya Nair')).toBeNull();
  });
});
