// The theme's fonts (design/theme.ts): Inter and JetBrains Mono, both SIL OFL. The files are served
// with the app from public/fonts, so no page asks a font service for them. Until they loaded, every
// screen fell back to the system font (friction 49).
//
// The web adds them as font faces with their weight range, then waits for them, so a snapshot never
// catches the fallback. A phone can't pick a weight from a variable TTF (SYS-01: every weight drew
// as regular on Android), so a phone build draws Inter from four static faces, which the app's
// native project holds as one family (`expo-font` in app.json), and loads only JetBrains Mono at
// run time through BuffCore's shell: `phoneFonts`, below.
import type { Fonts } from '@buffcore/app-shell';
import type { Theme } from '@buffcore/tokens';
import { useEffect, useState } from 'react';
import { Platform } from 'react-native';

/**
 * The families a phone build loads at run time, by the names design/theme.ts uses: JetBrains Mono
 * 2.304, a variable font (its licence beside it). Not Inter: loading it here would put one face
 * back in place of the native family. That family is Inter-Regular, -Medium, -SemiBold and -Bold
 * (400, 500, 600, 700), instances of assets/fonts/InterVariable.ttf (Inter 4.1, SIL OFL,
 * Inter-LICENSE.txt) at opsz 14, cut with fontTools' instancer, each named family "Inter" with
 * its weight class. The web keeps the WOFF2 faces below, which declare the weight range.
 */
export const phoneFonts: Fonts | undefined =
  Platform.OS === 'web'
    ? undefined
    : { 'JetBrains Mono': require('../assets/fonts/JetBrainsMono.ttf') };

/**
 * React Native draws a weight only in whole hundreds, on Android and iOS alike: 560, 620 or 650
 * draws as regular. A weight between two faces takes the face above it, so each step the theme
 * sets above a face stays heavier than it: 560 draws SemiBold (600), 620 and 650 Bold (700).
 */
export function phoneWeight(weight: number): number {
  return Math.ceil(weight / 100) * 100;
}

/** The theme a phone registers: its weights in whole hundreds. The web keeps every exact weight. */
export function phoneTheme(theme: Theme, os: string = Platform.OS): Theme {
  if (os === 'web') return theme;
  const weight = Object.fromEntries(
    Object.entries(theme.weight).map(([name, value]) => [name, phoneWeight(value)]),
  ) as Theme['weight'];
  return { ...theme, weight };
}

export interface FontFace {
  family: string;
  file: string;
  /** A single weight, or a range for a variable font ("100 900"). */
  weight: string;
}

export const THEME_FONTS: readonly FontFace[] = [
  { family: 'Inter', file: 'InterVariable.woff2', weight: '100 900' },
  { family: 'JetBrains Mono', file: 'JetBrainsMono-400-normal.woff2', weight: '400' },
  { family: 'JetBrains Mono', file: 'JetBrainsMono-500-normal.woff2', weight: '500' },
];

/** The @font-face rules for the faces, served from `base`. */
export function fontFaceCss(faces: readonly FontFace[], base = '/fonts/'): string {
  return faces
    .map(
      (face) =>
        `@font-face{font-family:"${face.family}";src:url("${base}${face.file}") format("woff2");` +
        `font-weight:${face.weight};font-style:normal;font-display:block}`,
    )
    .join('\n');
}

/** What the page loads before it shows: each family at the weights the theme uses. */
export const FONT_CHECKS = ['400 16px Inter', '600 16px Inter', '400 16px "JetBrains Mono"'];

const STYLE_ID = 'reach-theme-fonts';
const WAIT_MS = 3000;

/** Adds the faces to the page once and resolves when they are ready, or after 3 s regardless. */
export function loadWebFonts(doc: Document): Promise<void> {
  // A page with no font loading (a test's document, an old browser) shows at once.
  if (!doc.fonts?.load) return Promise.resolve();
  if (!doc.getElementById(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = fontFaceCss(THEME_FONTS);
    doc.head.appendChild(style);
  }
  const ready = Promise.all(FONT_CHECKS.map((font) => doc.fonts.load(font))).then(() => undefined);
  const late = new Promise<void>((resolve) => setTimeout(resolve, WAIT_MS));
  return Promise.race([ready, late]).catch(() => undefined);
}

/** True once the theme's fonts are ready, on the web; at once on a phone. */
export function useThemeFonts(): boolean {
  const web = Platform.OS === 'web' && typeof document !== 'undefined';
  const [ready, setReady] = useState(!web);
  useEffect(() => {
    if (!web) return;
    let live = true;
    void loadWebFonts(document).then(() => {
      if (live) setReady(true);
    });
    return () => {
      live = false;
    };
  }, [web]);
  return ready;
}
