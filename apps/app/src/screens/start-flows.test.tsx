import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentType, type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { lastEvents } from '../../../../prototype/data/product-data.ts';
import { WAITLIST_WELCOME, waitlister } from '../../../../prototype/data/start-flows.ts';
import { FlowScreen } from '../../../../prototype/flows-screens.tsx';
import { StripeScreen } from '../../../../prototype/import-screens.tsx';
import { PlaybookScreen } from '../../../../prototype/playbooks-screens.tsx';
import { pickerOf } from '../../../../prototype/product-data-props.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import type { Dispatch } from '../../../../prototype/screen-common.ts';
import { type State, seed } from '../../../../prototype/seeds.ts';
import { pickerFor } from '../../../../prototype/start-vars.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import { WaitlistPageScreen } from '../../../../prototype/waitlist-page-screen.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { SizeProvider } from './size.tsx';

// Waitlist and payments start flows (C-136): the join page's first name and its greeting, the
// welcome made from the waitlist's page, the start picker in a flow's first step, and "Payments
// start your flows" on the Stripe page, driven through the prototype's store.

afterEach(cleanup);

type ScreenProps = { page: Page; dispatch: Dispatch; c: ReturnType<typeof commonFor> };

function Live({ from, Screen }: { from: Page; Screen: ComponentType<ScreenProps> }) {
  const [page, setPage] = useState(from);
  const dispatch = (a: Action) => setPage((p) => reduce(p, a));
  return <Screen page={page} dispatch={dispatch as Dispatch} c={commonFor()} />;
}

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const play = (state: State, ...more: Action[]) => more.reduce(reduce, seed(state));
const live = (from: Page, Screen: ComponentType<ScreenProps>, locale: 'en' | 'es' = 'en') =>
  show(<Live from={from} Screen={Screen} />, locale);
const tap = (words: string) => fireEvent.click(screen.getByText(words));
const welcomeOn: Action[] = [{ type: 'flows-welcome-sheet' }, { type: 'flows-welcome-on' }];
const confirm: Action[] = [
  { type: 'waitlist-visit' },
  { type: 'waitlist-first', text: waitlister.first },
  { type: 'waitlist-email', text: waitlister.email },
  { type: 'waitlist-join' },
  { type: 'waitlist-confirm' },
];

describe('the waitlist page asks for a first name (C-136)', () => {
  it('takes a first name beside the email and greets them by it once they confirm', () => {
    live(play('waitlist-week', ...welcomeOn, { type: 'waitlist-visit' }), WaitlistPageScreen);
    const first = screen.getByLabelText('First name (optional)');
    // The browser can offer their given name.
    expect(first.getAttribute('autocomplete')).toBe('given-name');
    fireEvent.change(first, { target: { value: waitlister.first } });
    fireEvent.change(screen.getByLabelText('Your email'), { target: { value: waitlister.email } });
    expect(screen.getByText(/once to confirm, a welcome with your place/)).toBeTruthy();
    tap('Join the list');
    expect(screen.getByText('Check your email')).toBeTruthy();
  });

  it('greets by name, or with the plain title when it was left empty', () => {
    const placed = (first: string) =>
      play(
        'waitlist-week',
        { type: 'waitlist-visit' },
        { type: 'waitlist-first', text: first },
        { type: 'waitlist-email', text: waitlister.email },
        { type: 'waitlist-join' },
        { type: 'waitlist-confirm' },
      );
    live(placed('Priya'), WaitlistPageScreen);
    expect(screen.getByText('You’re on the list, Priya')).toBeTruthy();
    cleanup();
    live(placed('  '), WaitlistPageScreen);
    expect(screen.getByText('You’re on the list')).toBeTruthy();
  });

  it('counts her welcome when someone confirms, only while it is on', () => {
    const sent = (page: Page) =>
      page.reaches.flows.list.find((f) => f.id === WAITLIST_WELCOME)?.sent;
    expect(sent(play('waitlist-week', ...welcomeOn, ...confirm))).toBe(1);
    expect(sent(play('waitlist-week', { type: 'flows-waitlist-welcome' }, ...confirm))).toBe(0);
  });
});

describe('Welcome them when they join (C-136)', () => {
  it('turns the welcome on in one step, from a sheet with its email and who gets it', () => {
    live(play('waitlist-week'), PlaybookScreen);
    expect(screen.getByText('When someone joins')).toBeTruthy();
    tap('Welcome them when they join');
    expect(screen.getByText('Goes to each person who confirms a place, from now on')).toBeTruthy();
    expect(screen.getByText(/Once each, as soon as they confirm/)).toBeTruthy();
    tap('Turn it on');
    expect(screen.queryByText('Turn it on')).toBeNull();
    expect(screen.getByText('On. Nobody has joined since, so nobody has had it yet.')).toBeTruthy();
    expect(screen.getByText('Open the welcome')).toBeTruthy();
    const on = play('waitlist-week', ...welcomeOn);
    const welcome = on.reaches.flows.list.filter((f) => f.id === WAITLIST_WELCOME);
    expect(welcome.map((f) => f.status)).toEqual(['running']);
    expect(welcome[0]?.name).toBe('Welcome to the Lumen Notes for Teams waitlist');
    expect(on.screen).toBe('playbook');
    expect(on.reaches.tpl.fallbacks[WAITLIST_WELCOME]).toEqual({ 'first name': 'there' });
  });

  it('names the one it welcomed, with their place', () => {
    const back = play('waitlist-week', ...welcomeOn, ...confirm, {
      type: 'playbook-open',
      id: 'waitlist',
    });
    live(back, PlaybookScreen);
    expect(screen.getByText('On. Priya welcomed at #249.')).toBeTruthy();
  });

  it('opens its flow once made, set to start when someone joins, made once', () => {
    const opened = play('waitlist-week', { type: 'flows-waitlist-welcome' });
    expect(opened.screen).toBe('flow');
    expect(opened.reaches.flows.open).toBe(WAITLIST_WELCOME);
    const again = reduce(opened, { type: 'flows-waitlist-welcome' });
    expect(again.reaches.flows.list.filter((f) => f.id === WAITLIST_WELCOME)).toHaveLength(1);
    expect(again.reaches.tpl.fallbacks[WAITLIST_WELCOME]).toEqual({ 'first name': 'there' });
    cleanup();
    live(opened, FlowScreen);
    expect(screen.getByText('Someone joins your waitlist')).toBeTruthy();
    expect(screen.getByText('From your waitlist, once they confirm')).toBeTruthy();
  });
});

describe('the start picker (C-136)', () => {
  const paid = (...more: Action[]) =>
    play('section-reaches', { type: 'flows-paid-sample' }, { type: 'flows-off' }, ...more);

  it('says each start in plain words with where it comes from, and changes it', () => {
    live(paid({ type: 'flows-step', step: 'when' }), FlowScreen);
    expect(screen.getAllByText('Stripe says they paid').length).toBeGreaterThan(0);
    // Where each comes from in words: Stripe's own keys stay out.
    expect(screen.getAllByText('From Stripe, every 5 minutes')).toHaveLength(3);
    expect(screen.queryByText(/order_paid ·/)).toBeNull();
    expect(screen.getByText('When your product sends order_paid')).toBeTruthy();
    expect(screen.getByText('Brings plan and order total to this flow’s emails.')).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'When Stripe says they paid' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: 'When someone joins your waitlist' }));
    expect(screen.getAllByText('Someone joins your waitlist').length).toBeGreaterThan(0);
    expect(
      screen.getByText('Brings position, waitlist, and referred by to this flow’s emails.'),
    ).toBeTruthy();
  });

  it('says Stripe isn’t connected, on the flow and in the picker, with the way to connect it', () => {
    const off = play(
      'section-reaches',
      { type: 'stripe-disconnect' },
      { type: 'flows-paid-sample' },
      { type: 'flows-off' },
    );
    live(off, FlowScreen);
    expect(screen.getByText('Stripe isn’t connected')).toBeTruthy();
    expect(screen.getByText('Connect Stripe')).toBeTruthy();
    cleanup();
    live(reduce(off, { type: 'flows-step', step: 'when' }), FlowScreen);
    expect(screen.getAllByText('Stripe isn’t connected').length).toBeGreaterThan(1);
  });
});

describe('what a start brings to the picker (C-136)', () => {
  const c = commonFor();
  const names = (groups: ReturnType<typeof pickerFor>) =>
    groups.map((g) => [g.label ?? g.id, g.items.map((x) => x.name), g.note ?? '']);

  it('offers who referred them in the welcome, empty when nobody did', () => {
    const page = play('waitlist-week', ...welcomeOn);
    const [first] = pickerFor(page, c, WAITLIST_WELCOME, []);
    expect(first?.items.map((x) => x.name)).toEqual(['position', 'waitlist', 'referred by']);
    expect(first?.items[2]?.example).toBe('Nadia\u00A0· empty when nobody referred them');
  });

  it('offers Stripe’s payment first in a thank-you, the rest under the line that it isn’t sent', () => {
    const page = play('section-reaches', { type: 'flows-paid-sample' });
    const groups = names(pickerFor(page, c, 'thanks', pickerOf(c, lastEvents)));
    expect(groups[0]).toEqual(['When Stripe says they paid', ['plan', 'order total'], '']);
    const product = groups.find((g) => g[0] === 'product');
    expect(product?.[2]).toMatch(/doesn’t send these/);
    expect(groups.findIndex((g) => g[0] === 'product')).toBe(groups.length - 1);
  });
});

describe('Payments start your flows (C-136)', () => {
  it('names the last payment read and when, and what each start begins', () => {
    live(play('stripe-connected'), StripeScreen);
    expect(screen.getByText('Payments start your flows')).toBeTruthy();
    expect(screen.getByText('Pro · $24.00 from Tomas Rivera')).toBeTruthy();
    expect(screen.getByText('3 minutes ago')).toBeTruthy();
    expect(screen.getByText('Starts “Thank someone who pays”')).toBeTruthy();
    // How it reads, said once: payments by itself every 5 minutes, Read again only now.
    expect(screen.getAllByText(/every 5 minutes/)).toHaveLength(1);
    expect(screen.getByText(/by itself, every 5 minutes.*Read again only checks now/)).toBeTruthy();
  });

  it('asks her to reconnect a connection that can’t read payments, and reads again after', () => {
    live(play('stripe-connected', { type: 'stripe-payments-refused' }), StripeScreen);
    expect(screen.getByText('Reach can’t read payments from this connection')).toBeTruthy();
    // Its head says so, never "Connected", and reconnecting is the one primary.
    expect(screen.getByText('Can’t read payments')).toBeTruthy();
    expect(screen.queryByText('Connected')).toBeNull();
    expect(screen.queryByText('Read again')).toBeNull();
    expect(screen.getAllByText('Reconnect Stripe')).toHaveLength(1);
    tap('Reconnect Stripe');
    expect(screen.getByText('Pro · $24.00 from Tomas Rivera')).toBeTruthy();
    expect(screen.getByText('Read again')).toBeTruthy();
  });

  it('says once, before she connects, that it reads payments every 5 minutes, in Spanish too', () => {
    live(play('stripe'), StripeScreen, 'es');
    expect(screen.queryByText('Los pagos inician tus flujos')).toBeNull();
    expect(screen.getAllByText(/Cada 5 minutos/)).toHaveLength(1);
  });
});
