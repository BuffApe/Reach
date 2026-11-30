import { screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';

// The console's entry (main.tsx), run for real with the shell's two big pieces replaced by one-line
// stand-ins: no server is read and no API is called. What is checked is the choice it makes: the
// console on every page, and the prototype only on its own pages (development).
// Each test loads the whole shell afresh, which takes a while on a busy machine.
const SLOW = 60_000;
const admin = vi.fn((_options: unknown) => () => <p>The console</p>);
const prototypePages = vi.fn((_options: unknown) => () => <p>The prototype</p>);

vi.mock('@buffcore/admin-shell', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@buffcore/admin-shell')>()),
  createAdmin: (options: unknown) => admin(options),
  withConsoleSettings: async <T,>(options: T) => options,
}));
// The prototype's pages, its scenes and its views are not what is tested here (the snapshot is).
vi.mock('@buffcore/admin-shell/prototype', () => ({
  createPrototype: (options: unknown) => prototypePages(options),
}));
vi.mock('../../../prototype/scenes.ts', () => ({ default: [] }));
vi.mock('./prototype/views.ts', () => ({}));

beforeEach(() => {
  vi.resetModules();
  document.body.innerHTML = '<div id="root"></div>';
});

afterEach(() => {
  window.history.pushState({}, '', '/');
  admin.mockClear();
  prototypePages.mockClear();
});

it(
  'opens the console, with no Home and no Lines of its own',
  async () => {
    await import('./main.tsx');
    expect(await screen.findByText('The console', {}, { timeout: 30_000 })).toBeTruthy();
    expect(screen.queryByText('The prototype')).toBeNull();
    const options = admin.mock.calls[0]?.[0] as {
      home?: string;
      sections?: { items: { path: string }[] }[];
    };
    expect(options.home).toBeUndefined();
    // Its one section of its own is the staff's Workspaces (C-128), with Money (C-129) and Sending health (C-130) under it.
    expect(options.sections?.flatMap((s) => s.items.map((i) => i.path))).toEqual([
      '/workspaces',
      '/money',
      '/sending',
    ]);
  },
  SLOW,
);

it(
  'shows the prototype on its own page, in development, from the console’s own options',
  async () => {
    window.history.pushState({}, '', '/prototype');
    await import('./main.tsx');
    expect(await screen.findByText('The prototype', {}, { timeout: 30_000 })).toBeTruthy();
    expect(screen.queryByText('The console')).toBeNull();
    expect(prototypePages).toHaveBeenCalledOnce();
    expect(prototypePages.mock.calls[0]?.[0]).toMatchObject({ home: true });
  },
  SLOW,
);
