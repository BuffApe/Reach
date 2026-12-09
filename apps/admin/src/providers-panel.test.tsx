import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { consoleOptions } from './options.ts';

// C-131: the container around the providers panel asks `reach.get_providers` once and draws what it
// answers: the states are BuffCore's Status's, so it judges nothing itself. It sits on the Overview.
const api = { call: vi.fn() };
vi.mock('@buffcore/admin-shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/admin-shell')>()),
  useAdmin: () => ({ api }),
}));

const { ProvidersPanel, STATUS_PATH, ERRORS_PATH } = await import('./ProvidersPanel.tsx');

const show = () =>
  render(
    <I18nProvider translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale: 'en' })}>
      <ProvidersPanel />
    </I18nProvider>,
  );

const answer = {
  checkedAt: new Date().toISOString(),
  rows: [
    {
      kind: 'email-out',
      provider: 'Amazon SES',
      mode: 'live',
      status: 'down',
      lastSuccess: '2026-11-18T09:19:00.000Z',
    },
    { kind: 'email-in', status: 'off' },
    { kind: 'payments', provider: 'Stripe', mode: 'live', status: 'healthy' },
    { kind: 'ai', provider: 'Anthropic', mode: 'live', status: 'healthy' },
  ],
};

beforeEach(() => api.call.mockReset());
afterEach(() => vi.unstubAllGlobals());

it('asks the route once and draws its rows in the states it gives, saying what is down first', async () => {
  api.call.mockResolvedValue(answer);
  show();
  expect(screen.getByText('Reading the services…')).toBeTruthy();
  expect(await screen.findByText('Amazon SES')).toBeTruthy();
  expect(screen.getByText('Email out is down, so founders’ emails aren’t going out.')).toBeTruthy();
  expect(screen.getAllByText('Not set up').length).toBeGreaterThan(0);
  expect(api.call).toHaveBeenCalledTimes(1);
});

it('opens Operations › Status from a row, and Errors from a failure', async () => {
  api.call.mockResolvedValue(answer);
  const assign = vi.fn();
  vi.stubGlobal('location', { assign });
  show();
  fireEvent.click(await screen.findByText('Stripe'));
  expect(assign).toHaveBeenCalledWith(STATUS_PATH);
  // Email out is down: See errors opens Errors' list, since no group is tied to a service yet.
  fireEvent.click(screen.getByRole('button', { name: 'See errors' }));
  expect(assign).toHaveBeenCalledWith(ERRORS_PATH);
  expect(STATUS_PATH).toBe('/operations/status');
  expect(ERRORS_PATH).toBe('/operations/errors');
});

it('says what went wrong and tries again', async () => {
  api.call.mockRejectedValueOnce(new Error('offline'));
  show();
  const retry = await screen.findByText('Try again');
  api.call.mockResolvedValueOnce(answer);
  fireEvent.click(retry);
  expect(await screen.findByText('Amazon SES')).toBeTruthy();
  expect(api.call).toHaveBeenCalledTimes(2);
});

it('sits on the Overview as Reach’s panel, below BuffCore’s own', () => {
  const settings = {
    apiUrl: 'http://api.test',
    appUrl: 'http://app.test',
    environment: 'development',
  } as const;
  const panels = consoleOptions(settings).overview ?? [];
  expect(panels.map((p) => p.key)).toEqual(['providers']);
  expect(panels[0]?.title).toBe('admin.reach.providers.title');
});
