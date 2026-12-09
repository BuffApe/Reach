import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { StatusView } from '@buffcore/admin-shell/prototype';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { getProviders } from 'reach-extension/contract';
import type { ReactNode } from 'react';
import { expect, it, vi } from 'vitest';
import { type Scenario, scenarios } from '../../../prototype/data/console-providers.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { type ProviderRow, ProvidersView } from './ProvidersView.tsx';
import { OverviewWithPanels } from './prototype/OverviewWithPanels.tsx';
import {
  inboundLine,
  type LineStatus,
  type OpsReading,
  opsLine,
  type ProviderInput,
  rowsOf,
} from './provider-lines.ts';
import { SWEEP } from './test-time.ts';

const show = (ui: ReactNode, locale = 'en') =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale, pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const NOW = '2026-11-18T09:20:00Z';
const services: ProviderInput[] = [
  { kind: 'email-out', provider: 'Amazon SES', mode: 'live', lastSuccess: '2026-11-18T09:19:00Z' },
  {
    kind: 'email-in',
    provider: 'Amazon SES',
    mode: 'live',
    lastSuccess: '2026-11-18T09:16:00Z',
    inbound: { total: 12, failed: 0 },
  },
  { kind: 'payments', provider: 'Stripe', mode: 'live', lastSuccess: '2026-11-18T08:28:00Z' },
  { kind: 'ai', provider: 'Anthropic', mode: 'live', lastSuccess: '2026-11-18T09:18:00Z' },
];
const ops = (email: LineStatus = 'healthy', stripe: LineStatus = 'healthy'): OpsReading => ({
  traffic: [
    { kind: 'email', status: email },
    { kind: 'ai', status: 'healthy' },
  ],
  modules: [{ key: 'payments', lines: [{ key: 'payments.events', status: stripe }] }],
});
const working = rowsOf(services, ops());
const base = {
  rows: working,
  checkedAt: '2026-11-18T09:19:00Z',
  now: NOW,
  onOpenErrors: () => {},
  onOpenStatus: () => {},
};
const sesDown = (r: ProviderRow): ProviderRow =>
  r.kind === 'email-out' ? { ...r, status: 'down' } : r;
const stripeOff = (r: ProviderRow): ProviderRow =>
  r.kind === 'payments' ? { kind: 'payments', status: 'off' } : r;

it('judges mail in by BuffCore’s rule, and takes the rest from BuffCore’s own answer', () => {
  expect(inboundLine(undefined, undefined)).toBe('off');
  expect(inboundLine('Amazon SES', undefined)).toBe('unknown');
  expect(inboundLine('Amazon SES', { total: 0, failed: 0 })).toBe('unknown');
  expect(inboundLine('Amazon SES', { total: 9, failed: 9 })).toBe('down');
  expect(inboundLine('Amazon SES', { total: 10, failed: 2 })).toBe('degraded');
  expect(inboundLine('Amazon SES', { total: 10, failed: 1 })).toBe('healthy');
  const two: OpsReading = {
    traffic: [
      { kind: 'ai', status: 'healthy' },
      { kind: 'ai', status: 'degraded' },
    ],
  };
  // The AI providers as one line, the worst of them; no payments module is Unknown, never Healthy.
  expect(opsLine('ai', two)).toBe('degraded');
  expect(opsLine('payments', two)).toBe('unknown');
  expect(opsLine('email-out', two)).toBe('off');
  expect(opsLine('payments', ops('healthy', 'off'))).toBe('off');
  expect(opsLine('payments', { traffic: [], modules: [{ key: 'reach', lines: [] }] })).toBe(
    'unknown',
  );
  expect(opsLine('payments', { traffic: [], modules: [{ key: 'payments', lines: [] }] })).toBe(
    'unknown',
  );
  expect(working.map((r) => r.status)).toEqual(['healthy', 'healthy', 'healthy', 'healthy']);
  expect(working[1]).not.toHaveProperty('inbound');
});

it('gives Email out the word BuffCore’s Status gives Amazon SES, in every state', () => {
  for (const state of ['healthy', 'degraded', 'down'] as const) {
    const { container, unmount } = show(
      <>
        <StatusView
          checkedAt={NOW}
          processes={[]}
          stores={[]}
          traffic={[
            {
              key: 'email',
              name: 'Amazon SES',
              kind: 'email',
              status: state,
              total: 10,
              failed: 0,
            },
          ]}
          backups={[]}
          onRefresh={() => {}}
        />
        <ProvidersView {...base} rows={rowsOf(services, ops(state))} />
      </>,
    );
    const rowText = (name: string) =>
      [...container.querySelectorAll('[role="row"]')].find((el) => el.textContent?.startsWith(name))
        ?.textContent ?? '';
    const word = { healthy: 'Healthy', degraded: 'Degraded', down: 'Down' }[state];
    expect(rowText('Amazon SES')).toContain(word);
    expect(rowText('Email out')).toContain(word);
    unmount();
  }
});

it('gives Email in the word Reach’s own Status line gives it, in every state', () => {
  const heard = {
    healthy: { total: 12, failed: 0 },
    degraded: { total: 12, failed: 3 },
    down: { total: 9, failed: 9 },
  };
  for (const state of ['healthy', 'degraded', 'down'] as const) {
    const inbound = heard[state];
    const mail = services.map((s) => (s.kind === 'email-in' ? { ...s, inbound } : s));
    const line = {
      key: 'reach.email-in',
      name: 'Email in',
      status: inboundLine('Amazon SES', inbound),
    };
    const { container, unmount } = show(
      <>
        <StatusView
          checkedAt={NOW}
          processes={[]}
          stores={[]}
          traffic={[]}
          backups={[]}
          modules={[{ key: 'reach', name: 'Reach', lines: [line] }]}
          onRefresh={() => {}}
        />
        <ProvidersView {...base} rows={rowsOf(mail, ops())} />
      </>,
    );
    const word = { healthy: 'Healthy', degraded: 'Degraded', down: 'Down' }[state];
    const rows = [...container.querySelectorAll('[role="row"]')].filter((el) =>
      el.textContent?.startsWith('Email in'),
    );
    expect(rows).toHaveLength(2);
    for (const row of rows) expect(row.textContent).toContain(word);
    unmount();
  }
  // One odd mail in a quiet quarter hour is worth a look, never a page.
  expect(inboundLine('Amazon SES', { total: 1, failed: 1 })).toBe('degraded');
});

it('lists each service in Status’s words, says what Last worked counts, and when it was read', () => {
  show(<ProvidersView {...base} />);
  for (const word of ['Email out', 'Amazon SES', 'Anthropic', 'Live', '1 minute ago']) {
    expect(screen.getAllByText(word).length).toBeGreaterThan(0);
  }
  expect(screen.getAllByText('Healthy')).toHaveLength(4);
  expect(
    screen.getByText(/^Checked 1 minute ago\. Last worked is the last email sent/),
  ).toBeTruthy();
  // Nothing needs staff: no sentence over the table, and no button in a row.
  expect(screen.queryByText(/is down|struggling|isn’t set up|test mode/)).toBeNull();
  expect(screen.queryByRole('button', { name: 'See errors' })).toBeNull();
});

it('says first what is down, and See errors opens Errors; a row opens Status', () => {
  const onOpenErrors = vi.fn();
  const onOpenStatus = vi.fn();
  show(
    <ProvidersView
      {...base}
      rows={working.map(sesDown)}
      onOpenErrors={onOpenErrors}
      onOpenStatus={onOpenStatus}
    />,
  );
  expect(screen.getByText('Email out is down, so founders’ emails aren’t going out.')).toBeTruthy();
  expect(screen.getAllByText('Down')).toHaveLength(1);
  // One See errors, on the banner: the rows stay one height.
  fireEvent.click(screen.getByRole('button', { name: 'See errors' }));
  fireEvent.click(screen.getByText('Anthropic'));
  fireEvent.click(screen.getByText('Stripe'));
  expect(onOpenErrors).toHaveBeenCalledTimes(1);
  expect(onOpenStatus).toHaveBeenCalledTimes(2);
  // No Last failed: nothing ties an error group to a service until BuffCore tags one.
  expect(screen.queryByText('Last failed')).toBeNull();
});

it('says what Status heard as the banner’s second line, and when mail in was last heard (CONSOLE-11)', () => {
  const rowsIn = (s: Scenario) => rowsOf(s.services, readingOf(s));
  // Quiet is nothing heard: no counts, and none for mail in when nothing reached the hook.
  const quiet = rowsOf(
    services.map((p) => (p.kind === 'email-in' ? { ...p, inbound: { total: 0, failed: 0 } } : p)),
    { traffic: [{ kind: 'email', status: 'down', total: 3 }] },
  );
  expect(quiet.map((r) => r.heard)).toEqual([
    { total: 3, failed: 0 },
    undefined,
    undefined,
    undefined,
  ]);
  const { unmount } = show(<ProvidersView {...base} rows={rowsIn(scenarios.failing)} />);
  expect(screen.getByText('23 of 23 failed in 15 minutes')).toBeTruthy();
  unmount();
  const mailIn = show(
    <ProvidersView {...base} now="2026-11-18T09:20:00Z" rows={rowsIn(scenarios.mailInDown)} />,
  );
  expect(
    screen.getByText(/^9 of 9 refused in 15 minutes · last heard \d+ (minute|hour)s? ago$/),
  ).toBeTruthy();
  mailIn.unmount();
  const ai = working.map((r) =>
    r.kind === 'ai' ? { ...r, status: 'degraded' as const, heard: { total: 40, failed: 9 } } : r,
  );
  const calls = show(<ProvidersView {...base} rows={ai} />);
  expect(screen.getByText('9 of 40 AI calls failed in 15 minutes')).toBeTruthy();
  calls.unmount();
  // Nothing heard: the sentence alone.
  show(<ProvidersView {...base} rows={working.map(sesDown)} />);
  expect(screen.queryByText(/in 15 minutes/)).toBeNull();
});

/** A scenario's Status answer, as its scenes build it: the traffic's counts, and when mail in was heard. */
const readingOf = ({ reading }: Scenario): OpsReading => ({
  traffic: [
    { kind: 'email', ...reading.email },
    { kind: 'ai', ...reading.ai },
  ],
  modules: [
    { key: 'payments', lines: [{ key: 'payments.events', status: reading.stripe }] },
    {
      key: 'reach',
      lines: [{ key: 'reach.email-in', status: 'healthy', lastSeenAt: reading.heardAt ?? null }],
    },
  ],
});

it('draws only what the route answers, in every scenario the scenes draw', () => {
  const answer = getProviders.response.shape.rows.element.strict();
  for (const s of Object.values(scenarios))
    for (const row of rowsOf(s.services, readingOf(s)))
      expect(answer.safeParse(row).success).toBe(true);
  // Each scenario's states, not only its shape (CONSOLE-12): development's simulator is Not set up.
  const states = (s: Scenario) =>
    Object.fromEntries(rowsOf(s.services, readingOf(s)).map((r) => [r.kind, r.status]));
  expect(states(scenarios.working)).toEqual({
    'email-out': 'healthy',
    'email-in': 'healthy',
    payments: 'healthy',
    ai: 'healthy',
  });
  expect(states(scenarios.failing)['email-out']).toBe('down');
  expect(states(scenarios.paymentsOff).payments).toBe('off');
  expect(states(scenarios.development)).toEqual({
    'email-out': 'off',
    'email-in': 'off',
    payments: 'healthy',
    ai: 'healthy',
  });
  expect(states(scenarios.mailInDown)['email-in']).toBe('down');
  expect(states(scenarios.mailInDegraded)['email-in']).toBe('degraded');
  expect(states(scenarios.mailInOff)['email-in']).toBe('off');
  // Email in has no test mode: it is a live service, or not set up.
  for (const s of Object.values(scenarios))
    expect(s.services.find((p) => p.kind === 'email-in')?.mode).not.toBe('test');
});

it('says what struggles, in BuffCore’s word, after what is down and before what isn’t set up', () => {
  const degraded = working.map((r) =>
    r.kind === 'ai' ? { ...r, status: 'degraded' as const } : r,
  );
  const { unmount } = show(<ProvidersView {...base} rows={degraded.map(stripeOff)} />);
  expect(
    screen.getByText('The AI is struggling, so some drafts, sorting and website reads fail.'),
  ).toBeTruthy();
  expect(screen.getByText('Degraded')).toBeTruthy();
  unmount();
  show(<ProvidersView {...base} rows={degraded.map(sesDown)} />);
  expect(screen.getByText(/Email out is down/)).toBeTruthy();
  expect(screen.queryByText(/struggling/)).toBeNull();
});

it('says what isn’t set up in one neutral tone, with nothing in use, no mode and no times', () => {
  show(<ProvidersView {...base} rows={working.map(stripeOff)} />);
  expect(screen.getByText('Payments aren’t set up, so founders can’t add money.')).toBeTruthy();
  expect(screen.getAllByText('Not set up').length).toBeGreaterThan(0);
  expect(screen.getAllByText('—').length).toBeGreaterThan(0);
});

it('says no payments plainly on a server with no balances by design, never as a fault (C-144)', () => {
  show(<ProvidersView {...base} rows={working.map(stripeOff)} noBalances />);
  expect(
    screen.getByText(
      'This server has no balances, so it takes no payments. Whoever runs it pays its services.',
    ),
  ).toBeTruthy();
  expect(screen.queryByText(/founders can’t add money/)).toBeNull();
  // The row says the same, and the foot names no Stripe event.
  expect(screen.getByText('Not used on this server')).toBeTruthy();
  expect(screen.queryByText('Not set up')).toBeNull();
  expect(screen.queryByText(/Stripe event/)).toBeNull();
  expect(scenarios.ownServer.balances).toBe(false);
});

it('says which runs in test mode among live ones, Email in never; Unknown is a word', () => {
  const { unmount } = show(
    <ProvidersView
      {...base}
      rows={working.map((r) => (r.kind === 'email-in' ? r : { ...r, mode: 'test' as const }))}
    />,
  );
  expect(
    screen.getByText('Email out runs in test mode, so founders’ emails go only to the simulator.'),
  ).toBeTruthy();
  expect(screen.getAllByText('Test')).toHaveLength(3);
  unmount();
  const mixed = working.map((r) =>
    r.kind === 'payments' ? { ...r, mode: 'test' as const, status: 'unknown' as const } : r,
  );
  show(<ProvidersView {...base} rows={mixed} />);
  expect(
    screen.getByText('Payments run in test mode, so money founders add isn’t real.'),
  ).toBeTruthy();
  expect(screen.getByText('Unknown')).toBeTruthy();
});

it('never shows what it isn’t given a column for, such as a key', () => {
  const rows = [{ ...working[0], secret: 'never-shown-value' } as ProviderRow];
  const { container } = show(<ProvidersView {...base} rows={rows} />);
  expect(container.textContent).not.toContain('never-shown-value');
});

it('sits on the Overview as Reach’s panel, titled', () => {
  show(
    <OverviewWithPanels
      pinned={[]}
      needs={{ safety: 0, high: 0, support: 0, drafts: null, alerts: 0, reviews: 0 }}
      spend={null}
      status={[]}
      week={null}
      onOpen={() => {}}
      onOpenFlag={() => {}}
      providers={base}
    />,
  );
  expect(screen.getAllByText('Services Reach depends on').length).toBeGreaterThan(0);
  expect(screen.getAllByText('Amazon SES').length).toBeGreaterThan(0);
});

it(
  'says it in Spanish, in Status’s own words, and has a catalog word for every word in en-XA',
  () => {
    const { unmount } = show(
      <ProvidersView
        {...base}
        rows={[{ kind: 'payments', status: 'off' }, working[0] as ProviderRow]}
      />,
      'es',
    );
    expect(
      screen.getByText(
        'Los pagos no están configurados, así que los fundadores no pueden añadir dinero.',
      ),
    ).toBeTruthy();
    expect(screen.getByText('Funciona bien')).toBeTruthy();
    unmount();
    // No provider names or times but the check's: those are the service's and Intl's words.
    const { container } = show(
      <ProvidersView
        {...base}
        rows={[
          { kind: 'payments', status: 'off' },
          { kind: 'ai', status: 'healthy', mode: 'test' },
        ]}
      />,
      'en-XA',
    );
    const text = (container.textContent ?? '').replace(/1 minute ago/, '');
    expect(text.match(/\b[A-Za-z]{3,}\b/g)).toBeNull();
  },
  SWEEP,
);
