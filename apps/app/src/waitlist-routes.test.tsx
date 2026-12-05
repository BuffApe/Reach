import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import PlaybookRoute from './app/flows/playbooks/[id].tsx';
import Join from './app/join/[slug].tsx';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';
import { WaitlistPlaybook } from './screens/WaitlistPlaybook.tsx';

const rig = vi.hoisted(() => ({
  params: {} as Record<string, string>,
  reads: {} as Record<string, unknown>,
  outcomes: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
  replace: vi.fn(),
  push: vi.fn(),
  copy: vi.fn(),
  share: vi.fn(),
  reset: vi.fn(),
  errors: {} as Record<string, Error & { status?: number }>,
  retry: vi.fn(),
  online: true,
  role: 'owner',
}));
vi.mock('expo-router', () => ({
  router: { replace: rig.replace, push: rig.push },
  useLocalSearchParams: () => rig.params,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  errorText: () => 'Request failed',
}));
vi.mock('./screens/share.ts', () => ({ copyText: rig.copy, shareText: rig.share }));
vi.mock('./screens/use-workspace.ts', () => ({
  useWorkspace: () => ({ role: rig.role, isOwner: rig.role === 'owner' }),
  useOwner: () => (rig.role === 'watcher' ? undefined : { first: 'Maya' }),
}));
vi.mock('./screens/use-workspaces.ts', () => ({ useOnline: () => rig.online }));
vi.mock('./screens/playbooks-list-data.ts', () => ({
  useListRows: () => ({ props: { running: [], ready: [], later: [] }, refetch: rig.retry }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_api: unknown, route: { name: string }) => ({
    data: rig.reads[route.name],
    refetch: rig.retry,
    isPending: !rig.reads[route.name] && !rig.errors[route.name],
    error: rig.errors[route.name],
    isError: Boolean(rig.errors[route.name]),
  }),
  useAction: (_api: unknown, route: { name: string }) => ({
    mutate: (
      input: unknown,
      config?: { onSuccess?: (result: unknown) => void; onError?: (error: Error) => void },
    ) => {
      rig.calls.push([route.name, input]);
      const error = rig.errors[route.name];
      if (error) config?.onError?.(error);
      else config?.onSuccess?.(rig.outcomes[route.name]);
    },
    error: rig.errors[route.name],
    isError: Boolean(rig.errors[route.name]),
    reset: rig.reset,
  }),
}));

const url = 'https://app.example.test/join/lumen-notes';
const key = 'd2124229-4aab-4c45-b3cf-88ea97ab59ca';
const publicPage = {
  business: 'Lumen Notes',
  product: 'Lumen Notes for Teams',
  pitch: 'Join the beta.',
  reward: 'Early access',
  url,
  moveByFriends: true,
};
const go = {
  onBack: vi.fn(),
  onOpen: vi.fn(),
  onSentence: vi.fn(),
  onFlow: vi.fn(),
  onTopics: vi.fn(),
  onAi: vi.fn(),
  onLimits: vi.fn(),
  onEvents: vi.fn(),
  onAddMoney: vi.fn(),
  onReply: vi.fn(),
};
const ownerPage = {
  ...publicPage,
  state: 'on',
  capAt250: false,
  confirmed: 101,
  waiting: 1,
  pending: 1,
  top: [{ id: 'first', email: 'first@example.test', place: 1, friends: 1 }],
  flagged: { throwaway: 0, device: 0, burst: 0 },
  promises: [],
  version: 12,
  lineVersion: 'a'.repeat(64),
  milestone: { passed: 100, next: 250, at: '2026-11-28T13:00:00.000Z' },
  paused: false,
  balanceCents: 200,
  confirmationsWaiting: 0,
  sendingInvites: false,
  line: 'hello@example.test',
  confirmation: { subject: 'Confirm your place', body: 'The confirmation text.' },
  invite: { subject: 'Your invite', body: 'The full invite text.' },
  lastInvite: null,
};
function show(node: ReactNode, locale: 'en' | 'es' = 'en', size: 'phone' | 'desktop' = 'phone') {
  return render(
    <I18nProvider translator={createI18n({ locale, catalogs: [{ en, es }] })}>
      <SizeProvider size={size}>{node}</SizeProvider>
    </I18nProvider>,
  );
}
const tap = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
beforeEach(() => {
  rig.params = { slug: 'lumen-notes' };
  rig.reads = {
    open_waitlist: { ...publicPage, state: 'friend', position: null },
    get_waitlist: ownerPage,
  };
  rig.outcomes = {};
  rig.errors = {};
  rig.copy.mockReset().mockResolvedValue(true);
  localStorage.clear();
  rig.calls = [];
  rig.role = 'owner';
  rig.online = true;
});
afterEach(cleanup);

it('joins in Spanish and offers a single resend without using a referral as a private key', () => {
  rig.params.ref = key;
  rig.outcomes.join_waitlist = { state: 'sent', receipt: key };
  rig.outcomes.change_waitlist_visit = { ...publicPage, state: 'sent', position: null };
  show(<Join />, 'es');
  fireEvent.change(screen.getByPlaceholderText(/example|ejemplo/), {
    target: { value: 'person@example.test' },
  });
  tap(/apunt|inscríb|únete/i);
  expect(rig.calls[0]).toMatchObject([
    'join_waitlist',
    { body: { email: 'person@example.test', ref: key, company: '' } },
  ]);
  tap('Enviarlo otra vez');
  expect(rig.calls[1]).toMatchObject([
    'change_waitlist_visit',
    { body: { key, action: 'resend' } },
  ]);
  expect(screen.queryByRole('button', { name: 'Enviarlo otra vez' })).toBeNull();
});

it('asks before it confirms or leaves and displays the actual places gained', () => {
  rig.params.key = key;
  rig.reads.open_waitlist = { ...publicPage, state: 'confirm', position: null };
  rig.outcomes.change_waitlist_visit = {
    ...publicPage,
    state: 'confirmed',
    position: { place: 4, friends: 1, moved: 3, url: `${url}?ref=${key}` },
  };
  show(<Join />);
  expect(rig.calls).toEqual([]);
  tap('Confirm my place');
  expect(screen.getByText(/up 3 places/)).toBeTruthy();
  tap('Leave the list');
  expect(screen.getByText(/lose place #4/)).toBeTruthy();
  rig.outcomes.change_waitlist_visit = { ...publicPage, state: 'left', position: null };
  tap('Leave');
  expect(screen.getByText('You left the list')).toBeTruthy();
  tap('Join again');
  expect(rig.replace).toHaveBeenCalledWith({
    pathname: '/join/[slug]',
    params: { slug: 'lumen-notes' },
  });
});

it('shows the waitlist and milestones to teammates without the Owner’s actions', () => {
  rig.role = 'teammate';
  show(<WaitlistPlaybook go={go} />);
  expect(screen.getByText(/Passed 100 confirmed/)).toBeTruthy();
  expect(screen.getByText('Only Maya lets people in and changes the reward.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Let people in' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Change the reward' })).toBeNull();
});

it('quotes the next invitation and keeps the reward until the Owner acknowledges it', () => {
  show(<WaitlistPlaybook go={go} />);
  tap('Let people in');
  fireEvent.change(screen.getByLabelText('How many, from the top'), { target: { value: '1' } });
  expect(screen.getAllByText('first@example.test').length).toBeGreaterThan(0);
  expect(screen.getByText(/at most \$0.01/)).toBeTruthy();
  tap('Let 1 in');
  expect(rig.calls[0]).toEqual([
    'invite_waitlist',
    { body: { count: 1, lineVersion: 'a'.repeat(64) } },
  ]);
  tap('Change the reward');
  fireEvent.change(screen.getByLabelText('What people get'), { target: { value: 'A first look' } });
  rig.outcomes.save_waitlist_reward = { changed: false, count: 101, version: 12 };
  tap('Save');
  expect(screen.getByText(/101 people joined/)).toBeTruthy();
  rig.outcomes.save_waitlist_reward = { changed: true, count: 101, version: 13 };
  tap('Change it anyway');
  expect(rig.calls.at(-1)).toEqual([
    'save_waitlist_reward',
    { body: { reward: 'A first look', version: 12 } },
  ]);
});

it('sets up the waitlist through the playbook route and reads its page and email', () => {
  rig.params = { id: 'waitlist' };
  rig.reads.get_waitlist = {
    ...ownerPage,
    state: 'ready',
    reward: '',
    confirmed: 0,
    pending: 0,
    milestone: null,
  };
  show(<PlaybookRoute />);
  fireEvent.click(screen.getByRole('radio', { name: 'Places go in the order people confirm.' }));
  fireEvent.click(screen.getByRole('radio', { name: 'At 250 confirmed' }));
  tap('See your page');
  expect(screen.getByText('Your page, as people see it')).toBeTruthy();
  tap('Close');
  tap('Send “Confirm your place”');
  expect(screen.getAllByText('The confirmation text.')).toHaveLength(2);
  const closeMail = screen.getAllByRole('button', { name: 'Close' }).at(-1);
  if (!closeMail) throw new Error('Missing confirmation sheet close action');
  fireEvent.click(closeMail);
  tap('Open your page');
  expect(rig.calls[0]).toEqual([
    'set_waitlist',
    { body: { open: true, moveByFriends: false, capAt250: true } },
  ]);
});

it('copies both ways to share and closes the page while preserving past rewards', async () => {
  rig.reads.get_waitlist = {
    ...ownerPage,
    promises: [{ count: 2, reward: 'The old reward' }],
    lastInvite: { count: 2, until: '2026-12-05T13:00:00.000Z' },
    milestone: { passed: 1000, next: null, at: '2026-11-28T13:00:00.000Z' },
  };
  show(<WaitlistPlaybook go={go} />);
  expect(screen.getByText(/2 who joined before were promised/)).toBeTruthy();
  expect(screen.getByText(/2 let in/)).toBeTruthy();
  expect(screen.getByText(/Passed 1,000 confirmed/)).toBeTruthy();
  tap('Its link');
  await waitFor(() => expect(screen.getByText('Link copied.')).toBeTruthy());
  rig.copy.mockResolvedValue(false);
  tap('Code for your site');
  await waitFor(() =>
    expect(rig.share).toHaveBeenCalledWith(expect.stringContaining('<iframe'), 'Your page'),
  );
  fireEvent.click(screen.getByRole('switch'));
  expect(rig.calls.at(-1)).toMatchObject(['set_waitlist', { body: { open: false } }]);
});

it('shows the paused state and a source-address hint when confirmation mail cannot leave', () => {
  rig.reads.get_waitlist = { ...ownerPage, paused: true };
  show(<WaitlistPlaybook go={go} />);
  tap('See why');
  expect(rig.push).toHaveBeenCalledWith('/');
  tap('Let people in');
  fireEvent.change(screen.getByLabelText('How many, from the top'), { target: { value: '1' } });
  expect(screen.getByText(/nobody can be let in/)).toBeTruthy();
  tap('Close');
  cleanup();
  rig.reads.get_waitlist = { ...ownerPage, line: null, confirmationsWaiting: 5 };
  show(<WaitlistPlaybook go={go} />);
  expect(screen.getByText('Waiting for a sending address')).toBeTruthy();
  tap('Let people in');
  expect(screen.getByText('Set up a sending address to let people in.')).toBeTruthy();
});

it('sends an Owner to add money and keeps invite errors by the preview', () => {
  rig.reads.get_waitlist = { ...ownerPage, balanceCents: 0, confirmationsWaiting: 4, waiting: 50 };
  show(<WaitlistPlaybook go={go} />);
  tap('Add money');
  tap('Let people in');
  fireEvent.change(screen.getByLabelText('How many, from the top'), { target: { value: '999' } });
  expect(screen.getByText(/whole number, up to 50/)).toBeTruthy();
  fireEvent.change(screen.getByLabelText('How many, from the top'), { target: { value: '50' } });
  expect(screen.getByText('and 49 more')).toBeTruthy();
  const addMoney = screen.getAllByRole('button', { name: 'Add money' }).at(-1);
  if (!addMoney) throw new Error('Missing invite sheet add-money action');
  fireEvent.click(addMoney);
  expect(go.onAddMoney).toHaveBeenCalled();
  cleanup();
  rig.reads.get_waitlist = ownerPage;
  rig.errors.invite_waitlist = new Error('Late pause');
  rig.errors.save_waitlist_reward = new Error('Failed to save');
  show(<WaitlistPlaybook go={go} />);
  tap('Let people in');
  fireEvent.change(screen.getByLabelText('How many, from the top'), { target: { value: '1' } });
  expect(screen.getByText('Request failed')).toBeTruthy();
  tap('Let 1 in');
  expect(rig.retry).toHaveBeenCalled();
  tap('Close');
  tap('Change the reward');
  expect(screen.getByText('Request failed')).toBeTruthy();
  tap('Close');
});

it('shows queue progress while sending, and explains Owner-only controls to a Watcher', () => {
  rig.role = 'watcher';
  rig.reads.get_waitlist = { ...ownerPage, sendingInvites: true };
  show(<WaitlistPlaybook go={go} />);
  expect(screen.getByText('Invites are sending')).toBeTruthy();
  expect(screen.getByText('Only the Owner lets people in and changes the reward.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Let people in' })).toBeNull();
});

it('distinguishes invite acceptance and expired links, and retries a failed operation', () => {
  rig.params.invite = key;
  rig.reads.open_waitlist = { ...publicPage, state: 'invite', position: null };
  rig.errors.change_waitlist_visit = new Error('Temporarily unavailable');
  show(<Join />);
  expect(screen.getByText(/Try again\./)).toBeTruthy();
  tap('Use my invite');
  expect(rig.calls.at(-1)).toMatchObject([
    'change_waitlist_visit',
    { body: { key, action: 'accept' } },
  ]);
  cleanup();
  delete rig.errors.change_waitlist_visit;
  rig.outcomes.change_waitlist_visit = { ...publicPage, state: 'accepted', position: null };
  show(<Join />);
  tap('Use my invite');
  expect(screen.getByText(/signed up with Lumen/)).toBeTruthy();
  cleanup();
  rig.params.invite = 'expired-link';
  show(<Join />);
  expect(screen.getByText('This link has expired')).toBeTruthy();
});

it('shows the returning visitor only their own place and copies or shares their link', async () => {
  rig.params = { slug: 'lumen-notes', key, again: '1' };
  rig.reads.open_waitlist = {
    ...publicPage,
    state: 'already',
    position: { place: 1, friends: 0, moved: 0, url },
  };
  show(<Join />, 'en', 'desktop');
  tap('See your place');
  expect(screen.getByText('Your place on the list.')).toBeTruthy();
  tap('Copy your link');
  await waitFor(() => expect(rig.copy).toHaveBeenCalledWith(url));
  cleanup();
  show(<Join />);
  tap('See your place');
  tap('Share your link');
  expect(rig.share).toHaveBeenCalledWith(url, 'Lumen Notes');
});

it('validates the email field, captures the honeypot and can retry a failed request', () => {
  rig.errors.join_waitlist = Object.assign(new Error('Bad request'), { status: 400 });
  show(<Join />);
  tap('Try again');
  expect(rig.retry).toHaveBeenCalled();
  cleanup();
  delete rig.errors.join_waitlist;
  rig.outcomes.join_waitlist = { state: 'full', receipt: null };
  const view = show(<Join />);
  tap('Join the list');
  expect(screen.getByText(/Type your whole email/)).toBeTruthy();
  fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
    target: { value: 'a@example.test' },
  });
  const field = view.container.querySelector('input[name="company"]');
  if (!field) throw new Error('Missing honeypot field');
  fireEvent.change(field, { target: { value: 'A Company' } });
  tap('Join the list');
  expect(rig.calls.at(-1)).toMatchObject(['join_waitlist', { body: { company: 'A Company' } }]);
  expect(screen.getByText('The list is full')).toBeTruthy();
});

it('joins with a first name, and greets them by it on their place (C-136)', () => {
  rig.outcomes.join_waitlist = { state: 'sent', receipt: key };
  rig.reads.open_waitlist = { ...publicPage, state: 'open', position: null, welcomes: true };
  show(<Join />);
  expect(screen.getByText(/a welcome with your place/)).toBeTruthy();
  fireEvent.change(screen.getByPlaceholderText('First name (optional)'), {
    target: { value: 'Priya' },
  });
  fireEvent.change(screen.getByPlaceholderText('you@example.com'), {
    target: { value: 'priya@example.test' },
  });
  tap('Join the list');
  expect(rig.calls.at(-1)).toMatchObject([
    'join_waitlist',
    { body: { email: 'priya@example.test', firstName: 'Priya' } },
  ]);
  cleanup();
  rig.params = { slug: 'lumen-notes', key, again: '1' };
  rig.reads.open_waitlist = {
    ...publicPage,
    state: 'already',
    position: { place: 3, friends: 0, moved: 0, url, firstName: 'Priya' },
  };
  show(<Join />);
  tap('See your place');
  expect(screen.getByText(/Priya/)).toBeTruthy();
});

it('shows the welcome before it is on, turns it on in one step, then opens its flow (C-136)', () => {
  const welcomeEmail = { subject: 'You’re on the list, Priya', body: 'You’re number 1,204.' };
  rig.reads.get_waitlist = { ...ownerPage, welcome: null, welcomeEmail };
  show(<WaitlistPlaybook go={go} />);
  expect(
    screen.getByText(
      'Greet each person by their first name, with their place in line, as soon as they confirm.',
    ),
  ).toBeTruthy();
  tap('Welcome them when they join');
  expect(screen.getAllByText('You’re on the list, Priya').length).toBeGreaterThan(0);
  expect(screen.getByText('Goes to each person who confirms a place, from now on')).toBeTruthy();
  tap('Turn it on');
  expect(rig.calls.at(-1)).toEqual(['turn_on_waitlist_welcome', { body: {} }]);
  cleanup();
  rig.reads.get_waitlist = {
    ...ownerPage,
    welcome: { flow: 'f-welcome', on: true, sent: 1, last: { name: 'Priya', place: 1204 } },
    welcomeEmail,
  };
  show(<WaitlistPlaybook go={go} />);
  expect(screen.getByText('On. Priya welcomed at #1,204.')).toBeTruthy();
  tap('Open the welcome');
  expect(rig.push).toHaveBeenCalledWith('/flows/f-welcome');
});

it('reports unavailable public and signed-in pages and keeps the retry controls available', () => {
  delete rig.reads.open_waitlist;
  rig.errors.open_waitlist = Object.assign(new Error('Not found'), { status: 404 });
  show(<Join />);
  expect(screen.getByText("We can't find this page")).toBeTruthy();
  cleanup();
  rig.errors.open_waitlist = new Error('Failed');
  show(<Join />);
  tap('Try again');
  cleanup();
  rig.online = false;
  show(<Join />);
  expect(screen.getByText(/You’re offline/)).toBeTruthy();
  cleanup();
  rig.online = true;
  rig.errors.get_waitlist = new Error('Failed');
  delete rig.reads.get_waitlist;
  show(<WaitlistPlaybook go={go} />);
  tap('Try again');
  expect(rig.retry).toHaveBeenCalled();
});
