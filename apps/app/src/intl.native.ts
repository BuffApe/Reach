/**
 * On a phone only (Metro picks this file for iOS and Android; the web takes `intl.ts`).
 * Hermes, the phones' JavaScript engine, lacks Intl.ListFormat, RelativeTimeFormat, DisplayNames,
 * PluralRules and Locale, which Reach's words and BuffCore's app shell format with. Without them a
 * test APK crashed on Home ("undefined cannot be used as a constructor", from formatList). Each
 * polyfill applies only when the engine lacks it, in the order they depend on each other, with
 * data for the product's locales (`buffcore.config.ts`: en and es).
 */
import '@formatjs/intl-getcanonicallocales/polyfill.js';
import '@formatjs/intl-locale/polyfill.js';
import '@formatjs/intl-pluralrules/polyfill.js';
import '@formatjs/intl-pluralrules/locale-data/en.js';
import '@formatjs/intl-pluralrules/locale-data/es.js';
import '@formatjs/intl-listformat/polyfill.js';
import '@formatjs/intl-listformat/locale-data/en.js';
import '@formatjs/intl-listformat/locale-data/es.js';
import '@formatjs/intl-relativetimeformat/polyfill.js';
import '@formatjs/intl-relativetimeformat/locale-data/en.js';
import '@formatjs/intl-relativetimeformat/locale-data/es.js';
import '@formatjs/intl-displaynames/polyfill.js';
import '@formatjs/intl-displaynames/locale-data/en.js';
import '@formatjs/intl-displaynames/locale-data/es.js';
