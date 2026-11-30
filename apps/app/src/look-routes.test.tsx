// Layouts and signatures (C-088): the approved views, wired to what `flows` answers. The shell, the API client and the
// router are doubles; what the screens ask, what they send, where they go and what they say is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  canGoBack: vi.fn(() => true),
  search: {} as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  asked: {} as Record<string, unknown>,
  calls: [] as [string, unknown][],
  reset: vi.fn(),
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({ user: { name: 'Maya Torres' } }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (
    _client: unknown,
    route: { name: string },
    input: unknown,
    options?: { enabled?: boolean },
  ) => {
    sdk.asked[route.name] = input;
    return {
      data: options?.enabled === false ? undefined : sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: (answer: unknown) => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.({});
    },
    isPending: false,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' | 'en-XA' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const layout = (over: object = {}) => ({
  id: 'd1',
  domainId: 'd1',
  domain: 'lumennotes.example',
  name: 'Lumen Notes',
  style: 'bold',
  logo: true,
  logoFrom: 'site',
  logoFile: null as string | null,
  lines: ['hello@lumennotes.example', 'support@lumennotes.example'],
  saved: true,
  ...over,
});
const plain = layout({
  id: 'shared',
  domainId: null,
  domain: null,
  name: 'Plain',
  style: 'plain',
  logo: false,
  lines: [],
  saved: false,
});
const maya = {
  id: 'u1',
  kind: 'person',
  name: 'Maya Torres',
  body: 'Maya\nLumen Notes',
  saved: true,
};
const hello = {
  id: 'l1',
  kind: 'line',
  name: 'hello@lumennotes.example',
  body: 'The Lumen Notes team',
  saved: false,
};
const support = {
  id: 'l2',
  kind: 'line',
  name: 'support@lumennotes.example',
  body: 'We read every reply.',
  saved: true,
};
const look = (over: object = {}) => ({
  layouts: [plain, layout()],
  signatures: [maya, hello, support],
  ...over,
});

beforeEach(() => {
  sdk.answers = {
    get_look: look(),
    get_postal_address: { address: '12 Test Street\nExampleville' },
  };
  sdk.loading = false;
  sdk.failed = [];
  sdk.asked = {};
  nav.search = { id: 'd1' };
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
});

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const save = () => screen.getByText('Save').closest('button') as HTMLButtonElement;

describe('Layouts and signatures', () => {
  const list = () => import('./app/more/look/index.tsx');

  it('lists a layout for each domain and who signs, each saying which emails it is for', async () => {
    const { default: Look } = await list();
    show(<Look />);
    expect(sdk.asked.get_look).toEqual({});
    expect(screen.getByText('Plain')).toBeTruthy();
    expect(screen.getByText('Your emails until your own address is ready')).toBeTruthy();
    expect(screen.getByText('lumennotes.example · 2 addresses')).toBeTruthy();
    expect(screen.getByText('Maya · Every email you send')).toBeTruthy();
    expect(
      screen.getByText(
        'We read every reply. · Ends emails from support@lumennotes.example, in place of yours',
      ),
    ).toBeTruthy();
    // A line with no signature of its own says so.
    expect(
      screen.getByText(
        'Not set yet · Ends emails from hello@lumennotes.example, in place of yours',
      ),
    ).toBeTruthy();
  });

  it('opens one, and goes back to More', async () => {
    const { default: Look } = await list();
    show(<Look />);
    fireEvent.click(screen.getByText('Lumen Notes'));
    expect(nav.push).toHaveBeenLastCalledWith('/more/look/d1');
    fireEvent.click(screen.getByText('Maya Torres'));
    expect(nav.push).toHaveBeenLastCalledWith('/more/look/u1');
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });

  it('says when it cannot load, asks again, and speaks Spanish', async () => {
    sdk.failed = ['get_look'];
    const { default: Look } = await list();
    show(<Look />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.refetch).toHaveBeenCalled();
    sdk.failed = [];
    show(<Look />, 'es');
    expect(screen.getAllByText('Diseños y firmas').length).toBeGreaterThan(0);
  });
});

describe('One layout', () => {
  const page = () => import('./app/more/look/[id].tsx');

  it('shows the layout, the addresses it frames and the sample email, with nothing to save yet', async () => {
    const { default: LookItem } = await page();
    show(<LookItem />);
    expect(field('Name').value).toBe('Lumen Notes');
    expect(
      // Which addresses it frames, in one line under its name (SEND-16).
      screen.getByText('lumennotes.example · 2 addresses'),
    ).toBeTruthy();
    expect(screen.getByText('12 Test Street, Exampleville')).toBeTruthy();
    expect(screen.getByText('Maya · Lumen Notes')).toBeTruthy();
    expect(screen.getByText('From your site profile')).toBeTruthy();
    expect(save().disabled).toBe(true);
  });

  it('saves a change for the domain, says what it changes, and goes back to what it was', async () => {
    const { default: LookItem } = await page();
    show(<LookItem />);
    fireEvent.change(field('Name'), { target: { value: 'Lumen' } });
    fireEvent.click(screen.getByText('Soft'));
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByText(/^Changes every email from hello@lumennotes.example/)).toBeTruthy();
    fireEvent.click(save());
    expect(sdk.calls).toEqual([
      [
        'save_layout',
        {
          body: {
            domainId: 'd1',
            name: 'Lumen',
            style: 'soft',
            logo: false,
            logoFrom: 'site',
            logoFile: null,
          },
        },
      ],
    ]);
    expect(screen.getByText('Saved')).toBeTruthy();
    fireEvent.click(screen.getByText('Go back to the last layout'));
    expect(sdk.calls.at(-1)).toEqual([
      'save_layout',
      {
        body: {
          domainId: 'd1',
          name: 'Lumen Notes',
          style: 'bold',
          logo: true,
          logoFrom: 'site',
          logoFile: null,
        },
      },
    ]);
    expect(screen.queryByText('Go back to the last layout')).toBeNull();
  });

  it('switches to the logo file she picked, and back, but not while she has picked none', async () => {
    const { default: LookItem } = await page();
    show(<LookItem />);
    // No file yet: the switch does nothing.
    fireEvent.click(screen.getByText('Use a different logo'));
    expect(save().disabled).toBe(true);
  });

  it('uses the logo file she picked', async () => {
    sdk.answers = {
      ...sdk.answers,
      get_look: look({ layouts: [plain, layout({ logoFile: 'mark.png' })] }),
    };
    const { default: LookItem } = await page();
    show(<LookItem />);
    fireEvent.click(screen.getByText('Use a different logo'));
    expect(screen.getByText('mark.png, a file you picked')).toBeTruthy();
    expect(save().disabled).toBe(false);
    fireEvent.click(screen.getByText('Use the logo from my site profile'));
    expect(save().disabled).toBe(true);
  });

  it('says the shared layout is for the emails until her own address is ready, and that her address is missing', async () => {
    nav.search = { id: 'shared' };
    sdk.answers = { ...sdk.answers, get_postal_address: { address: null } };
    const { default: LookItem } = await page();
    show(<LookItem />);
    expect(field('Name').value).toBe('Plain');
    expect(
      screen.getAllByText('Your emails until your own address is ready').length,
    ).toBeGreaterThan(0);
    expect(screen.getByText('Your postal address is missing')).toBeTruthy();
    fireEvent.click(screen.getByText('Add your address'));
    expect(nav.push).toHaveBeenCalledWith('/more/settings/postal-address');
    fireEvent.change(field('Name'), { target: { value: '  ' } });
    // A blank name is nothing to save.
    expect(save().disabled).toBe(true);
    fireEvent.change(field('Name'), { target: { value: 'Mine' } });
    fireEvent.click(save());
    expect(sdk.calls[0]).toEqual([
      'save_layout',
      {
        body: {
          domainId: null,
          name: 'Mine',
          style: 'plain',
          logo: false,
          logoFrom: 'site',
          logoFile: null,
        },
      },
    ]);
  });
});

describe('One signature', () => {
  const page = () => import('./app/more/look/[id].tsx');

  it("saves a line's own signature, and goes back to the one before", async () => {
    nav.search = { id: 'l2' };
    const { default: LookItem } = await page();
    show(<LookItem />);
    expect(field('The signature').value).toBe('We read every reply.');
    // Named for how it signs, the address one line under it (SEND-16).
    expect(screen.getAllByText('We read every reply.').length).toBeGreaterThan(0);
    expect(screen.getByText('support@lumennotes.example')).toBeTruthy();
    expect(save().disabled).toBe(true);
    fireEvent.change(field('The signature'), { target: { value: 'The team\nWe reply fast.' } });
    fireEvent.click(save());
    expect(sdk.calls).toEqual([
      [
        'save_signature',
        { body: { kind: 'line', ownerId: 'l2', body: 'The team\nWe reply fast.' } },
      ],
    ]);
    fireEvent.click(screen.getByText('Go back to the last signature'));
    expect(sdk.calls.at(-1)).toEqual([
      'save_signature',
      { body: { kind: 'line', ownerId: 'l2', body: 'We read every reply.' } },
    ]);
  });

  it('suggests words for a signature she has not saved, which she can save as they are, with no way back', async () => {
    nav.search = { id: 'l1' };
    const { default: LookItem } = await page();
    show(<LookItem />);
    expect(field('The signature').value).toBe('The Lumen Notes team');
    expect(save().disabled).toBe(false);
    fireEvent.click(save());
    expect(sdk.calls).toEqual([
      ['save_signature', { body: { kind: 'line', ownerId: 'l1', body: 'The Lumen Notes team' } }],
    ]);
    expect(screen.queryByText('Go back to the last signature')).toBeNull();
  });

  it('saves her own signature, which ends every email she sends', async () => {
    nav.search = { id: 'u1' };
    const { default: LookItem } = await page();
    show(<LookItem />);
    expect(screen.getByText('Every email you send')).toBeTruthy();
    expect(screen.getByText(/^Changes how every email you send ends/)).toBeTruthy();
    fireEvent.change(field('The signature'), { target: { value: '' } });
    expect(save().disabled).toBe(true);
    fireEvent.change(field('The signature'), { target: { value: 'Maya' } });
    fireEvent.click(save());
    expect(sdk.calls[0]).toEqual([
      'save_signature',
      { body: { kind: 'person', ownerId: 'u1', body: 'Maya' } },
    ]);
  });

  it('says when it cannot load or the one asked for is not there, and asks again', async () => {
    nav.search = { id: 'nobody' };
    const { default: LookItem } = await page();
    show(<LookItem />);
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalled();
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('speaks Spanish and the pseudo-locale', async () => {
    nav.search = { id: 'u1' };
    const { default: LookItem } = await page();
    show(<LookItem />, 'es');
    expect(screen.getByText('Cada correo que envías tú')).toBeTruthy();
    show(<LookItem />, 'en-XA');
    expect(screen.getAllByRole('button').length).toBeGreaterThan(0);
  });
});

describe('A template’s email', () => {
  it('takes the layout and signature of the address it goes from', async () => {
    nav.search = { id: 't1' };
    sdk.answers = {
      ...sdk.answers,
      get_site: { profile: { businessName: 'Lumen Notes' } },
      get_events: { source: null, events: [] },
      list_lines: {
        items: [{ id: 'l2', kind: 'email', address: 'support@lumennotes.example', ownerId: 'u1' }],
        nextCursor: null,
      },
      get_template: {
        template: {
          id: 't1',
          purpose: 'updates',
          channel: 'email',
          name: 'Welcome',
          lineId: 'l2',
          current: 1,
          last: null,
          usedBy: [],
        },
        versions: [
          {
            n: 1,
            at: '2026-11-14T13:55:00.000Z',
            subject: 'Hi',
            body: 'Hello.',
            fallback: '',
            variables: [],
          },
        ],
      },
    };
    const { default: Template } = await import('./app/flows/templates/[id].tsx');
    show(<Template />);
    // The email as it arrives leads, always shown (SEND-15).
    // The line's own signature wins, in the domain's layout, ahead of the footer.
    expect(screen.getByText('We read every reply.')).toBeTruthy();
    expect(screen.getByText('12 Test Street, Exampleville')).toBeTruthy();
    expect(screen.getByText('Lumen Notes')).toBeTruthy();
  });

  it("falls back to the owner's signature, and shows a picked logo file", async () => {
    nav.search = { id: 't1' };
    sdk.answers = {
      ...sdk.answers,
      get_look: look({
        layouts: [plain, layout({ logoFile: 'mark.png', logoFrom: 'file' })],
        signatures: [maya, support],
      }),
      get_site: { profile: { businessName: 'Lumen Notes' } },
      get_events: { source: null, events: [] },
      list_lines: {
        items: [{ id: 'l1', kind: 'email', address: 'hello@lumennotes.example', ownerId: 'u1' }],
        nextCursor: null,
      },
      get_template: {
        template: {
          id: 't1',
          purpose: 'transactional',
          channel: 'email',
          name: 'Receipt',
          lineId: 'l1',
          current: 1,
          last: null,
          usedBy: [],
        },
        versions: [
          {
            n: 1,
            at: '2026-11-14T13:55:00.000Z',
            subject: 'Hi',
            body: 'Hello.',
            fallback: '',
            variables: [],
          },
        ],
      },
    };
    const { default: Template } = await import('./app/flows/templates/[id].tsx');
    show(<Template />);
    // The email as it arrives leads, always shown (SEND-15).
    expect(screen.getByText('Maya · Lumen Notes')).toBeTruthy();
    expect(screen.getByText('Choose what you hear about')).toBeTruthy();
    expect(screen.getByLabelText('mark.png')).toBeTruthy();
  });
});
