import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { HomeView, type HomeViewProps } from './HomeView.tsx';
import { type Size, SizeProvider } from './size.tsx';

/** Render Home with the app's real words, at the size a phone, tablet or computer has. */
function show(ui: ReactNode, size: Size = 'phone', locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const tap = (words: string) => fireEvent.click(screen.getByText(words));
const noop = () => {};

const home: HomeViewProps = {
  name: 'Maya',
  today: 'Wednesday, November 18',
  balance: '$1.94',
  siteRead: true,
  emailSent: true,
  peopleCount: 300,
  domain: 'none',
  next: 'domain',
  onBalance: noop,
  onNext: noop,
  onPeople: noop,
};

describe('Home in look C (C-123)', () => {
  it('opens with the date, then the greeting and her face', () => {
    show(<HomeView {...home} />);
    expect(screen.getByText('Wednesday, November 18')).toBeTruthy();
    expect(screen.getByText('Hello, Maya')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'Maya' })).toBeTruthy();
  });

  it('puts the next step, what is done and the note in one card, with its action', () => {
    const onNext = vi.fn();
    show(<HomeView {...home} onNext={onNext} />);
    expect(screen.getByText('Next: connect your own address')).toBeTruthy();
    expect(screen.getByText('So your emails come from you.')).toBeTruthy();
    // What is done is one quiet line; her people have their own card, so it doesn't repeat them.
    expect(screen.getByText('Done: website read and first email sent')).toBeTruthy();
    expect(screen.getAllByText(/300 people in/)).toHaveLength(1);
    expect(screen.getByText(/For now, Reach sends only to you\./)).toBeTruthy();
    // The button names the step (HOME-03).
    tap('Connect your address');
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('says the balance once, at the card foot, and opens it', () => {
    const onBalance = vi.fn();
    show(<HomeView {...home} onBalance={onBalance} />);
    expect(screen.getAllByText('$1.94')).toHaveLength(1);
    tap('Balance');
    expect(onBalance).toHaveBeenCalledOnce();
  });

  it('says when the balance runs low, and leads with the pause at zero (HOME-04)', () => {
    const first = show(<HomeView {...home} balance="$0.40" balanceLevel="low" />);
    expect(screen.getByText('Running low')).toBeTruthy();
    first.unmount();
    show(<HomeView {...home} balance="$0.00" balanceLevel="zero" />);
    expect(screen.getByText('Your balance is $0.00, so sending is paused')).toBeTruthy();
  });

  it('leaves the balance to the rail on a computer, unless it runs low', () => {
    const first = show(<HomeView {...home} />, 'desktop');
    expect(screen.queryByText('$1.94')).toBeNull();
    expect(screen.getByText('Connect your address')).toBeTruthy();
    first.unmount();
    show(<HomeView {...home} balance="$0.40" balanceLevel="low" />, 'desktop');
    expect(screen.getByText('Running low')).toBeTruthy();
  });

  it('keeps the balance on a tablet, whose rail has none', () => {
    show(<HomeView {...home} />, 'tablet');
    expect(screen.getByText('$1.94')).toBeTruthy();
  });

  it('opens her people from their card', () => {
    const onPeople = vi.fn();
    show(<HomeView {...home} onPeople={onPeople} />);
    tap('See your people');
    expect(onPeople).toHaveBeenCalledOnce();
  });

  it('says a pause in one line with its action, in place of the next step', () => {
    const onPaused = vi.fn();
    show(
      <HomeView
        {...home}
        domain="ready"
        next="update"
        paused={{ title: 'Sending is paused', action: 'See why' }}
        onPaused={onPaused}
      />,
    );
    expect(screen.getByText('Sending is paused')).toBeTruthy();
    expect(screen.queryByText('Next: tell your beta users something')).toBeNull();
    expect(screen.queryByText('Write the update')).toBeNull();
    tap('See why');
    expect(onPaused).toHaveBeenCalledOnce();
  });

  it('offers reading the website first', () => {
    const onNext = vi.fn();
    show(
      <HomeView
        {...home}
        siteRead={false}
        emailSent={false}
        peopleCount={0}
        next="website"
        onNext={onNext}
      />,
    );
    expect(screen.getByText("Let's set up your business")).toBeTruthy();
    expect(screen.queryByText(/^Done:/)).toBeNull();
    tap('Paste your website');
    expect(onNext).toHaveBeenCalledOnce();
  });

  it('says it in Spanish', () => {
    show(<HomeView {...home} />, 'phone', 'es');
    expect(screen.getByText('Hola, Maya')).toBeTruthy();
    expect(screen.getByText('Conecta tu dirección')).toBeTruthy();
    expect(screen.getByText('Saldo')).toBeTruthy();
  });
});
