import { adminCatalog } from '@buffcore/admin-shell/catalogs';
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import { sendingOf, WEEK } from '../../../prototype/data/console-sending.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };

// C-130: the containers around the two views: `/sending` reads `reach.list_sending`, and a workspace's Sending tab
// reads its own row, then pauses or resumes through the route with a reason. Only an Owner has the buttons; a write
// that fails changes nothing and the dialog says so.
const api = { call: vi.fn() };
const useRoute = vi.fn();
let roles: string[] | undefined = ['owner'];
vi.mock('@buffcore/admin-shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/admin-shell')>()),
  useAdmin: () => ({ api, me: roles ? { operator: { roles } } : {} }),
}));
vi.mock('@buffcore/sdk/react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/sdk/react')>()),
  useRoute: (...args: unknown[]) => useRoute(...args),
}));

const { SendingScreen, sendingTabPath } = await import('./SendingScreen.tsx');
const { WorkspaceSendingTab } = await import('./WorkspaceSendingTab.tsx');

const show = (ui: ReactNode) =>
  render(
    <I18nProvider
      translator={createI18n({ catalogs: [adminCatalog, { en, es }], locale: 'en', pseudo: true })}
    >
      {ui}
    </I18nProvider>,
  );

const answer = (names: string[]) => ({
  rows: names.map((name) => ({ ...sendingOf(name), workspaceId: name.toLowerCase() })),
  range: { from: WEEK.from, to: WEEK.to },
  timeZone: 'America/New_York',
  supportEmail: 'support@buffape.com',
  readAt: WEEK.to,
});
const read = (names: string[], refetch = vi.fn()) =>
  useRoute.mockReturnValue({ isPending: false, data: answer(names), refetch });

beforeEach(() => {
  api.call.mockReset();
  useRoute.mockReset();
  roles = ['owner'];
});

it('reads every workspace from the route and opens one on its Sending tab', () => {
  read(['Kettle & Crumb', 'Fernwood Yoga']);
  const assign = vi.fn();
  vi.stubGlobal('location', { assign });
  show(<SendingScreen />);
  expect(useRoute.mock.calls[0]?.[2]).toEqual({ query: {} });
  fireEvent.click(screen.getByText('Kettle & Crumb'));
  expect(assign).toHaveBeenCalledWith('/people/accounts?account=kettle%20%26%20crumb&tab=sending');
  expect(sendingTabPath('a b')).toBe('/people/accounts?account=a%20b&tab=sending');
  vi.unstubAllGlobals();
});

it('waits for the route, and says what went wrong with a way to try again', () => {
  useRoute.mockReturnValue({ isPending: true });
  const first = show(<SendingScreen />);
  expect(first.container.textContent).not.toContain('Workspace');
  first.unmount();
  const refetch = vi.fn();
  useRoute.mockReturnValue({ isPending: false, error: new Error('down'), refetch });
  show(<SendingScreen />);
  fireEvent.click(screen.getByText('Try again'));
  expect(refetch).toHaveBeenCalledTimes(1);
});

it('asks the route for the one workspace the account page names, and waits or fails in place', () => {
  useRoute.mockReturnValue({ isPending: true });
  const first = show(<WorkspaceSendingTab id="acct-9" />);
  expect(useRoute.mock.calls[0]?.[2]).toEqual({ query: { accountId: 'acct-9' } });
  first.unmount();
  const refetch = vi.fn();
  useRoute.mockReturnValue({ isPending: false, error: new Error('down'), refetch });
  const second = show(<WorkspaceSendingTab id="acct-9" />);
  fireEvent.click(screen.getByText('Try again'));
  expect(refetch).toHaveBeenCalledTimes(1);
  second.unmount();
  // A route that answers no row for it is an error too, never a blank page.
  useRoute.mockReturnValue({ isPending: false, data: { ...answer([]), rows: [] }, refetch });
  show(<WorkspaceSendingTab id="acct-9" />);
  fireEvent.click(screen.getByText('Try again'));
  expect(refetch).toHaveBeenCalledTimes(2);
});

it('pauses with a reason: asks for one first, then sends it for this workspace, and says it worked', async () => {
  const refetch = vi.fn().mockResolvedValue(undefined);
  read(['Harbor Bikes'], refetch);
  api.call.mockResolvedValue({ pausedAt: WEEK.to, told: 1 });
  show(<WorkspaceSendingTab id="harbor-id" />);
  fireEvent.click(screen.getByRole('button', { name: 'Pause sending' }));
  expect(screen.getByText('Pause sending for Harbor Bikes?')).toBeTruthy();
  // No reason: the dialog asks for one, and nothing is sent.
  fireEvent.click(screen.getAllByRole('button', { name: 'Pause sending' }).at(-1) as HTMLElement);
  expect(screen.getByText('Say why first.')).toBeTruthy();
  expect(api.call).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '  Checked the list.  ' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Pause sending' }).at(-1) as HTMLElement);
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  const [route, input] = api.call.mock.calls[0] as [{ name: string }, object];
  expect(route.name).toBe('pause_sending');
  expect(input).toEqual({
    params: { accountId: 'harbor-id' },
    body: { reason: 'Checked the list.' },
  });
  // Done: the dialog is gone, the page is read again, and the done line says what happened.
  await screen.findByText(/^Sending paused for Harbor Bikes/);
  expect(refetch).toHaveBeenCalled();
  expect(screen.queryByText('Pause sending for Harbor Bikes?')).toBeNull();
  // The done line lets go when asked.
  fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText(/^Sending paused for Harbor Bikes/)).toBeNull();
});

it('resumes with a reason, the same way, through its own route', async () => {
  read(['Granite Studio']);
  api.call.mockResolvedValue({ resumed: true });
  show(<WorkspaceSendingTab id="granite-id" />);
  fireEvent.click(screen.getByRole('button', { name: 'Resume sending' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'They fixed their list' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Resume sending' }).at(-1) as HTMLElement);
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  const [route, input] = api.call.mock.calls[0] as [{ name: string }, object];
  expect(route.name).toBe('resume_sending');
  expect(input).toEqual({
    params: { accountId: 'granite-id' },
    body: { reason: 'They fixed their list' },
  });
  await screen.findByText(/^Sending resumed for Granite Studio/);
});

it('says when the write failed, changes nothing and keeps the dialog open to try again', async () => {
  read(['Harbor Bikes']);
  api.call.mockRejectedValueOnce(new Error('down'));
  show(<WorkspaceSendingTab id="harbor-id" />);
  fireEvent.click(screen.getByRole('button', { name: 'Pause sending' }));
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Checked the list.' } });
  fireEvent.click(screen.getAllByRole('button', { name: 'Pause sending' }).at(-1) as HTMLElement);
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  expect(await screen.findByText(/Nothing changed/i)).toBeTruthy();
  expect(screen.getByText('Pause sending for Harbor Bikes?')).toBeTruthy();
  expect(screen.queryByText(/^Sending paused for Harbor Bikes/)).toBeNull();
  // Cancel closes it with nothing sent beyond that one try.
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  expect(screen.queryByText('Pause sending for Harbor Bikes?')).toBeNull();
  expect(api.call).toHaveBeenCalledTimes(1);
});

it('names what waits when there is something due, and says nothing of it when nothing is', () => {
  // Fernwood's next update is due; Harbor has nothing waiting.
  read(['Fernwood Yoga']);
  const first = show(<WorkspaceSendingTab id="fern-id" />);
  fireEvent.click(screen.getByRole('button', { name: 'Pause sending' }));
  expect(
    screen.getByText(/^Waits?: \d+ updates? to [\d,]+ people, (the first )?due /),
  ).toBeTruthy();
  first.unmount();
  read(['Harbor Bikes']);
  const second = show(<WorkspaceSendingTab id="harbor-id" />);
  fireEvent.click(screen.getByRole('button', { name: 'Pause sending' }));
  expect(screen.getByText('Pause sending for Harbor Bikes?')).toBeTruthy();
  second.unmount();
});

it('says, over the rule’s own pause, that it takes the hold, and asks as Reach’s', async () => {
  read(['Bluebird Supply']);
  api.call.mockResolvedValue({ pausedAt: WEEK.to, told: 1 });
  show(<WorkspaceSendingTab id="bluebird-id" />);
  fireEvent.click(screen.getByRole('button', { name: 'Pause as Reach’s' }));
  // It names what happens: the rule's pause becomes Reach's, and its OK says the same (CONSOLE-05).
  expect(screen.getByText('Make Bluebird Supply’s pause Reach’s?')).toBeTruthy();
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Their list is bad.' } });
  expect(screen.getByText(/^Its team can resume the bounce rule’s pause/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Pause sending' })).toBeNull();
  fireEvent.click(
    screen.getAllByRole('button', { name: 'Pause as Reach’s' }).at(-1) as HTMLElement,
  );
  await waitFor(() => expect(api.call).toHaveBeenCalledTimes(1));
  expect((api.call.mock.calls[0] as [{ name: string }])[0].name).toBe('pause_sending');
});

it('gives Support everything to read and no button, and says why', () => {
  roles = ['support'];
  read(['Harbor Bikes']);
  show(<WorkspaceSendingTab id="harbor-id" />);
  expect(screen.queryByRole('button', { name: 'Pause sending' })).toBeNull();
  expect(screen.getByText('Only an Owner pauses or resumes a workspace’s sending.')).toBeTruthy();
});

it('treats an operator with no roles as no Owner', () => {
  roles = [];
  read(['Granite Studio']);
  show(<WorkspaceSendingTab id="granite-id" />);
  expect(screen.queryByRole('button', { name: 'Resume sending' })).toBeNull();
});

it('treats a console with no operator as no Owner either', () => {
  roles = undefined;
  read(['Granite Studio']);
  show(<WorkspaceSendingTab id="granite-id" />);
  expect(screen.queryByRole('button', { name: 'Resume sending' })).toBeNull();
});
