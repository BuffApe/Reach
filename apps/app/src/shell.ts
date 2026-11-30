import { createAppShell } from '@buffcore/app-shell';
import product from '../../../buffcore.config.ts';
import { extensions } from './extensions.gen.ts';
import { phoneFonts } from './fonts.ts';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { intlLoaders } from './i18n/intl-locales.gen.ts';

/** reach on the app shell: its API, its languages, its strings, the Intl pieces a phone lacks, and its fonts. */
export const { AppShell, api, PrototypeFonts } = createAppShell({
  api: { baseUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4700' },
  product,
  catalogs: [{ en, es }],
  // The Intl data Hermes lacks, for en and es only (`ape i18n generate` writes the list).
  intlLoaders,
  fonts: phoneFonts,
  // What the extensions give the app (`ape add` writes the list); their screens are routes.
  extensions,
  release: '0.8.11',
});
