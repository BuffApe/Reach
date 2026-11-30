import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { stripeReview } from '../../../../prototype/data/reviews.ts';
import { seed } from '../../../../prototype/seeds.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import { keptFromStripe, stripeStatus } from '../../../../prototype/stripe-props.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { ImportSourceView } from './ImportSourceView.tsx';
import { StripeView, type StripeViewProps } from './StripeView.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const play = (page: Page, ...actions: Action[]) => actions.reduce(reduce, page);

const base: StripeViewProps = {
  status: 'connect',
  account: 'Lumen Notes',
  customers: '27',
  readAt: 'Nov 15, 2026, 10:40 AM',
  kept: 2,
  onBack: noop,
  onClose: noop,
  onConnect: noop,
  onReview: noop,
  onRead: noop,
  onDisconnect: noop,
};

describe('StripeView, her real account (C-110)', () => {
  it('says what it reads and never touches before she leaves, and sends her to Stripe', () => {
    const onConnect = vi.fn();
    show(<StripeView {...base} onConnect={onConnect} />);
    expect(screen.getByText('What Reach reads')).toBeTruthy();
    expect(screen.getByText("Each customer's name and email")).toBeTruthy();
    expect(screen.getByText('Payments, amounts and cards')).toBeTruthy();
    expect(screen.getByText('Reading sends nobody a message and costs nothing.')).toBeTruthy();
    tap('Connect Stripe');
    expect(onConnect).toHaveBeenCalledOnce();
  });

  it('says Stripe’s page is opening, and offers nothing to tap twice', () => {
    const onConnect = vi.fn();
    show(<StripeView {...base} status="opening" onConnect={onConnect} />);
    expect(screen.getByText("Opening Stripe's own page")).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Connect Stripe/ }));
    expect(onConnect).not.toHaveBeenCalled();
  });

  it('says what happened when she declines or Stripe fails, and tries again', () => {
    const onConnect = vi.fn();
    const first = show(<StripeView {...base} status="declined" onConnect={onConnect} />);
    expect(screen.getByText("You didn't connect Stripe")).toBeTruthy();
    tap('Try again');
    first.unmount();
    show(<StripeView {...base} status="failed" onConnect={onConnect} />);
    expect(screen.getByText("Stripe didn't answer")).toBeTruthy();
    tap('Try again');
    expect(onConnect).toHaveBeenCalledTimes(2);
  });

  it('comes back connected to her account, with the customers found, then the review', () => {
    const onReview = vi.fn();
    show(<StripeView {...base} status="found" onReview={onReview} />);
    expect(screen.getByText('Connected to Lumen Notes')).toBeTruthy();
    expect(screen.getByText('27')).toBeTruthy();
    tap('Check who comes in');
    expect(onReview).toHaveBeenCalledOnce();
  });

  it('once connected, says when it last read, reads again, and disconnects', () => {
    const onRead = vi.fn();
    const onDisconnect = vi.fn();
    show(<StripeView {...base} status="connected" onRead={onRead} onDisconnect={onDisconnect} />);
    expect(screen.getByText('Lumen Notes')).toBeTruthy();
    expect(screen.getByText('Last read Nov 15, 2026, 10:40 AM')).toBeTruthy();
    tap('Read again');
    tap('Disconnect');
    expect(onRead).toHaveBeenCalledOnce();
    expect(onDisconnect).toHaveBeenCalledOnce();
  });

  it('keeps Disconnect in the sheet on a computer', () => {
    const onDisconnect = vi.fn();
    const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
    render(
      <I18nProvider translator={translator}>
        <SizeProvider size="desktop">
          <StripeView {...base} status="connected" onDisconnect={onDisconnect} />
        </SizeProvider>
      </I18nProvider>,
    );
    tap('Read again');
    tap('Disconnect');
    expect(onDisconnect).toHaveBeenCalledOnce();
  });

  it('says what stopped once disconnected, and that her people stay', () => {
    const first = show(<StripeView {...base} status="disconnected" />);
    expect(screen.getByText('Stripe is disconnected')).toBeTruthy();
    expect(screen.getByText('The 2 people who came in from it stay in your people.')).toBeTruthy();
    first.unmount();
    show(<StripeView {...base} status="disconnected" kept={0} />);
    expect(screen.getByText('Nobody came in from it, so nothing else changes.')).toBeTruthy();
  });

  it('keeps C-010’s connected prop until C-110 is built, and says it in Spanish', () => {
    const first = show(
      <StripeView {...base} status={undefined} account={undefined} connected={false} />,
    );
    expect(screen.getByText('Connect Stripe')).toBeTruthy();
    first.unmount();
    const second = show(<StripeView {...base} status={undefined} account={undefined} connected />);
    expect(screen.getByText('Connected')).toBeTruthy();
    second.unmount();
    show(<StripeView {...base} status="connected" />, 'es');
    expect(screen.getByText('Leer de nuevo')).toBeTruthy();
    expect(screen.getByText('Desconectar')).toBeTruthy();
  });

  it('names her account on the chooser once it is connected', () => {
    show(<ImportSourceView onClose={noop} onSource={noop} stripe="Lumen Notes" />);
    expect(screen.getByText('Connected to Lumen Notes')).toBeTruthy();
  });
});

describe('her Stripe account in the store (C-110)', () => {
  it('connects back at once with what it found, then is connected once the review opens', () => {
    const found = seed('stripe-found');
    expect(stripeStatus(found.stripe)).toBe('found');
    expect(found.stripe.readAt).toBe(found.now);
    expect(stripeStatus(play(found, { type: 'stripe-seen' }).stripe)).toBe('connected');
  });

  it('fails offline, and reads nothing when she declines', () => {
    const offline: Page = { ...seed('stripe'), net: 'offline' };
    expect(stripeStatus(play(offline, { type: 'stripe-connect' }).stripe)).toBe('failed');
    const declined = seed('stripe-declined');
    expect(stripeStatus(declined.stripe)).toBe('declined');
    expect(declined.stripe.readAt).toBeNull();
    expect(stripeStatus(seed('stripe-failed').stripe)).toBe('failed');
    expect(stripeStatus(play(declined, { type: 'stripe-connect' }).stripe)).toBe('found');
  });

  it('reads again only when connected, and disconnecting keeps her people', () => {
    const later = seed('stripe-connected');
    expect(stripeStatus(later.stripe)).toBe('connected');
    const again = play({ ...later, now: '2026-11-21T09:00:00Z' }, { type: 'stripe-read' });
    expect(again.stripe.readAt).toBe('2026-11-21T09:00:00Z');
    const off = seed('stripe-disconnected');
    expect(stripeStatus(off.stripe)).toBe('disconnected');
    expect(off.people).toEqual(later.people);
    expect(keptFromStripe(off)).toBe(stripeReview.people);
    expect(play(off, { type: 'stripe-read' }).stripe).toEqual(off.stripe);
  });

  it('neither reads nor disconnects offline, and never connects twice', () => {
    const later: Page = { ...seed('stripe-connected'), net: 'offline' };
    expect(play(later, { type: 'stripe-read' }).stripe).toEqual(later.stripe);
    expect(play(later, { type: 'stripe-disconnect' }).stripe).toEqual(later.stripe);
    const online = seed('stripe-connected');
    for (const a of ['stripe-connect', 'stripe-open', 'stripe-decline', 'stripe-fail'] as const)
      expect(play(online, { type: a }).stripe).toEqual(online.stripe);
  });

  it('counts nobody kept before anyone came in from Stripe', () => {
    expect(keptFromStripe(seed('stripe-found'))).toBe(0);
  });
});
