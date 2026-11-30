// The app's prototype pages: /prototype opens the home (with the URL's look, no panel), and a
// production build sends it home. The home itself is the template's `prototype/home.tsx`.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import '../themes.ts';

vi.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ embed: '1', mode: 'light', locale: 'en', scale: '1' }),
}));

describe('the prototype pages', () => {
  it('opens the app at /prototype, without the panel', async () => {
    const { HomeRoute } = await import('./home-route.tsx');
    const page = renderToStaticMarkup(<HomeRoute />);
    expect(page).toContain('Get started');
    expect(page).not.toContain('Prototype controls');
    // It imports the whole prototype, which grows with each change: 18 s alone, past 30 s on a
    // busy computer, so it gets two minutes.
  }, 120_000);

  it('sends a production build to the app', async () => {
    vi.stubGlobal('__DEV__', false);
    const route = await import('../app/prototype.tsx');
    expect(typeof route.default).toBe('function');
    vi.unstubAllGlobals();
  });
});
