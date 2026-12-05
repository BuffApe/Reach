/**
 * Her product's data, as the Sources screen shows it (C-135): the example she copies, in curl and
 * as `fetch` for her app, and what each event carried, in her language.
 */
import type { T } from '@buffcore/i18n';
import type { EventProperty } from './EventsView.tsx';

/** A property's value as her product sends it: text, a number (kept as one), or yes or no. */
export type PropValue = string | number | boolean;

/** The event the example sends: its name, who it is about, and what it carries. */
export interface ExampleEvent {
  name: string;
  person: { name: string; email: string };
  properties: Readonly<Record<string, PropValue>>;
}

/** The body her product posts: the key, the event's name, the person and the properties. */
const bodyOf = (key: string, event: ExampleEvent) => ({
  key,
  name: event.name,
  person: event.person,
  properties: event.properties,
});

/** The JSON body, indented two spaces, each line after the first moved in by `indent`. */
const json = (value: unknown, indent: string) =>
  JSON.stringify(value, null, 2).split('\n').join(`\n${indent}`);

/**
 * The example, ready to paste: curl for a terminal, or `fetch` for her app's server. `key` is the
 * key as it goes in: whole right after she made it, else `YOUR_KEY` (C-135, C-137).
 */
export function exampleCode(
  kind: 'curl' | 'fetch',
  address: string,
  key: string,
  event: ExampleEvent,
): string {
  return postCode(kind, address, bodyOf(key, event));
}

/** One POST of `body` as JSON, ready to paste: curl for a terminal, or `fetch` for her app's server. */
export function postCode(kind: 'curl' | 'fetch', address: string, body: unknown): string {
  if (kind === 'curl') {
    // In single quotes for the shell: a quote inside a value closes and reopens them.
    const quoted = json(body, '  ').replaceAll("'", "'\\''");
    return [
      `curl -X POST ${address} \\`,
      `  -H "Content-Type: application/json" \\`,
      `  -d '${quoted}'`,
    ].join('\n');
  }
  return [
    `await fetch("${address}", {`,
    `  method: "POST",`,
    `  headers: { "Content-Type": "application/json" },`,
    `  body: JSON.stringify(${json(body, '  ')}),`,
    `});`,
  ].join('\n');
}

/**
 * What an event carried, as rows: each name in words (`order_total` reads "order total", as a
 * template's `{order total}` does), a number in her language's digits, yes or no in words, and a
 * link marked as one.
 */
export function propertyRows(
  t: T,
  locale: string,
  properties: Readonly<Record<string, PropValue>>,
): EventProperty[] {
  return Object.entries(properties).map(([name, value]) => ({
    name: name.replaceAll('_', ' '),
    // A link counts only when it is https (C-135); it keeps one line where it is shown.
    ...(typeof value === 'string' && value.startsWith('https://') ? { link: true } : {}),
    value:
      typeof value === 'number'
        ? new Intl.NumberFormat(locale).format(value)
        : typeof value === 'boolean'
          ? t(value ? 'app.events.prop.yes' : 'app.events.prop.no')
          : value,
  }));
}
