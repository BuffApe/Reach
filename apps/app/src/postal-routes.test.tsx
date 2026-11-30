// Your postal address (C-063): the approved view, wired to what `flows` answers. The shell, the API
// client and the router are doubles; what the screen asks, what it says and where it goes is tested.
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
}));
const sdk = vi.hoisted(() => ({
  answers: {} as Record<string, unknown>,
  loading: false,
  failed: [] as string[],
  refetch: vi.fn(),
  calls: [] as [string, unknown][],
  reset: vi.fn(),
}));

vi.mock('expo-router', () => ({ router: nav }));
vi.mock('@buffcore/app-shell', () => ({
  useShell: () => ({ api: {} }),
  useMe: () => ({ user: { name: 'Maya Torres' } }),
}));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }) => ({
    data: sdk.answers[route.name],
    isPending: sdk.loading,
    isError: sdk.failed.includes(route.name),
    refetch: sdk.refetch,
  }),
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (input: unknown, options?: { onSuccess?: () => void }) => {
      sdk.calls.push([route.name, input]);
      options?.onSuccess?.();
    },
    isPending: false,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const ADDRESS = '12 Test Street\nExampleville, EX 00000';

beforeEach(() => {
  sdk.answers = { get_postal_address: { address: null } };
  sdk.loading = false;
  sdk.failed = [];
  nav.canGoBack.mockReturnValue(true);
});
afterEach(() => {
  sdk.calls = [];
  vi.clearAllMocks();
});

describe('Your postal address', () => {
  const open = () => import('./app/more/settings/postal-address.tsx');
  const field = () => screen.getByLabelText('Postal address') as HTMLTextAreaElement;

  it('asks once, with the reason, and says what waits for it', async () => {
    const { default: Postal } = await open();
    show(<Postal />);
    expect(screen.getAllByText('Your postal address').length).toBeGreaterThan(0);
    // Why, in one line (SEND-16).
    expect(
      screen.getByText('The law asks for it in marketing email. A PO box works.'),
    ).toBeTruthy();
    expect(screen.getByText('Updates and flows wait for this')).toBeTruthy();
    expect(
      screen.getByText(
        /^Updates and your flows that send marketing email wait until it is saved\./,
      ),
    ).toBeTruthy();
    expect(field().value).toBe('');
    // Nothing to save until she writes it.
    expect((screen.getByText('Save address').closest('button') as HTMLButtonElement).disabled).toBe(
      true,
    );
  });

  it('saves what she typed, and then says it is saved', async () => {
    const { default: Postal } = await open();
    show(<Postal />);
    fireEvent.change(field(), { target: { value: ` ${ADDRESS} ` } });
    fireEvent.click(screen.getByText('Save address'));
    expect(sdk.calls).toEqual([['set_postal_address', { body: { address: ` ${ADDRESS} ` } }]]);
    // It is read again, so what she sees is what the gate will use.
    expect(sdk.refetch).toHaveBeenCalled();
  });

  it('shows the saved address, and asks to save again only after she changes it', async () => {
    sdk.answers = { get_postal_address: { address: ADDRESS } };
    const { default: Postal } = await open();
    show(<Postal />);
    expect(screen.getByText('Address saved')).toBeTruthy();
    expect(field().value).toBe(ADDRESS);
    expect((screen.getByText('Saved').closest('button') as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(field(), { target: { value: '1 First Street' } });
    expect(screen.queryByText('Address saved')).toBeNull();
    expect(screen.getByText('Updates and flows wait for this')).toBeTruthy();
    fireEvent.click(screen.getByText('Save address'));
    expect(sdk.calls).toEqual([['set_postal_address', { body: { address: '1 First Street' } }]]);
  });

  it('does not save a blank address', async () => {
    const { default: Postal } = await open();
    show(<Postal />);
    fireEvent.change(field(), { target: { value: '   ' } });
    fireEvent.click(screen.getByText('Save address'));
    expect(sdk.calls).toEqual([]);
  });

  it('goes back, or to More when there is nothing to go back to', async () => {
    const { default: Postal } = await open();
    show(<Postal />);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });

  it('says it did not load, and tries again', async () => {
    sdk.failed = ['get_postal_address'];
    const { default: Postal } = await open();
    show(<Postal />);
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledOnce();
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('is in Spanish', async () => {
    const { default: Postal } = await open();
    show(<Postal />, 'es');
    expect(screen.getAllByText('Tu dirección postal').length).toBeGreaterThan(0);
    expect(screen.getByText(/tus flujos que envían correo de marketing/)).toBeTruthy();
    expect(screen.getByText('Guardar dirección')).toBeTruthy();
  });
});
