// The theme's fonts load on the web before a screen shows (friction 49), and a phone draws each
// weight from a real face (SYS-01).
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { theme } from '../../../design/theme.ts';
import {
  FONT_CHECKS,
  fontFaceCss,
  loadWebFonts,
  phoneFonts,
  phoneTheme,
  phoneWeight,
  THEME_FONTS,
  useThemeFonts,
} from './fonts.ts';

describe('the theme on a phone', () => {
  it('keeps a weight a face has', () => {
    expect([400, 500, 600, 700].map(phoneWeight)).toEqual([400, 500, 600, 700]);
  });

  it('draws a weight between faces with the face above it', () => {
    expect([560, 620, 650].map(phoneWeight)).toEqual([600, 700, 700]);
  });

  it('registers whole-hundred weights on Android and iOS, and changes nothing else', () => {
    for (const os of ['android', 'ios']) {
      const phone = phoneTheme(theme, os);
      expect(phone.weight).toEqual({
        'weight-regular': 400,
        'weight-medium': 500,
        'weight-semibold': 600,
        'weight-bold': 700,
        'weight-heading': 700,
      });
      expect({ ...phone, weight: theme.weight }).toEqual(theme);
    }
  });

  it('leaves the web every exact weight', () => {
    expect(phoneTheme(theme, 'web')).toBe(theme);
    expect(phoneTheme(theme)).toBe(theme);
    expect(theme.weight['weight-semibold']).toBe(560);
  });

  it('loads no font at run time on the web, where the WOFF2 faces serve', () => {
    expect(phoneFonts).toBeUndefined();
  });

  it('loads only JetBrains Mono at run time on a phone, leaving Inter to the native family', async () => {
    vi.resetModules();
    const { Platform } = await import('react-native');
    const was = Platform.OS;
    Object.assign(Platform, { OS: 'android' });
    try {
      const native = await import('./fonts.ts');
      expect(Object.keys(native.phoneFonts ?? {})).toEqual(['JetBrains Mono']);
    } finally {
      Object.assign(Platform, { OS: was });
    }
  });
});

describe('the theme fonts', () => {
  afterEach(() => {
    document.getElementById('reach-theme-fonts')?.remove();
    vi.useRealTimers();
  });

  it('names every family the theme uses, served with the app', () => {
    const css = fontFaceCss(THEME_FONTS);
    expect(css).toContain('font-family:"Inter";src:url("/fonts/InterVariable.woff2")');
    expect(css).toContain('font-weight:100 900');
    expect(css).toContain('font-family:"JetBrains Mono"');
    expect(css).not.toMatch(/https?:/);
  });

  it('adds the faces once and waits for each weight the theme uses', async () => {
    const load = vi.fn(() => Promise.resolve([]));
    Object.defineProperty(document, 'fonts', { value: { load }, configurable: true });
    await loadWebFonts(document);
    await loadWebFonts(document);
    expect(document.querySelectorAll('#reach-theme-fonts')).toHaveLength(1);
    expect(load.mock.calls.map((call) => (call as unknown[])[0])).toEqual([
      ...FONT_CHECKS,
      ...FONT_CHECKS,
    ]);
  });

  it('shows at once on a page that cannot load fonts', async () => {
    Object.defineProperty(document, 'fonts', { value: undefined, configurable: true });
    await expect(loadWebFonts(document)).resolves.toBeUndefined();
    expect(document.getElementById('reach-theme-fonts')).toBeNull();
  });

  it('shows the screen when a font fails to load', async () => {
    const load = vi.fn(() => Promise.reject(new Error('no font')));
    Object.defineProperty(document, 'fonts', { value: { load }, configurable: true });
    await expect(loadWebFonts(document)).resolves.toBeUndefined();
  });

  it('shows the screen after 3 seconds even when a font never arrives', async () => {
    vi.useFakeTimers();
    const never = new Promise<never>(() => {});
    Object.defineProperty(document, 'fonts', {
      value: { load: () => never },
      configurable: true,
    });
    const done = vi.fn();
    const shown = loadWebFonts(document).then(done);
    await vi.advanceTimersByTimeAsync(3000);
    await shown;
    expect(done).toHaveBeenCalled();
  });

  it('holds the screen until the fonts are ready, then shows it', async () => {
    const waiting: ((value: unknown[]) => void)[] = [];
    const load = vi.fn(() => new Promise<unknown[]>((resolve) => waiting.push(resolve)));
    Object.defineProperty(document, 'fonts', { value: { load }, configurable: true });
    const { result } = renderHook(() => useThemeFonts());
    expect(result.current).toBe(false);
    for (const arrive of waiting) arrive([]);
    await waitFor(() => expect(result.current).toBe(true));
  });

  it('does not show a screen that has already gone', async () => {
    const load = vi.fn(() => Promise.resolve([]));
    Object.defineProperty(document, 'fonts', { value: { load }, configurable: true });
    const { result, unmount } = renderHook(() => useThemeFonts());
    unmount();
    await Promise.resolve();
    expect(result.current).toBe(false);
  });
});
