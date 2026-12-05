/**
 * Your product's data in every email (C-135), as the screens read it: the event to copy, the last
 * events with what each carried, whom it was about, what each starts and an email that waits, and
 * a template's variables filled from her product's own last event, each with its fallback, and the
 * picker's names with an example, what starts the email first. The scenes and the prototype's app
 * both build their props here, so they say the same.
 */
import type { T } from '@buffcore/i18n';
import type { EventExample, EventRow, EventStart } from '../apps/app/src/screens/EventsView.tsx';
import { exampleCode, propertyRows } from '../apps/app/src/screens/events-example.ts';
import { whenShort } from '../apps/app/src/screens/inbox-words.ts';
import { YOUR_KEY } from '../apps/app/src/screens/send-example.ts';
import type { TemplateVariable, VariableGroup } from '../apps/app/src/screens/TemplateView.tsx';
import type { FlowRec } from './data/flows.ts';
import { NOW } from './data/ledger.ts';
import { siteProfile, workspace } from './data/maya.ts';
import { events as c009 } from './data/people.ts';
import { exampleEvent, type ProductEvent } from './data/product-data.ts';

/** What the props are written with: her language's words and formats. */
export interface Words {
  t: T;
  locale: string;
}

/**
 * The example in both ways of sending, as shown and as copied: her whole key only right after she
 * made it (`newKey`, made up), else `YOUR_KEY`, since Reach keeps only a hash of each key.
 */
export const exampleOf = (newKey?: string): EventExample[] =>
  (['curl', 'fetch'] as const).map((id) => {
    const code = exampleCode(id, c009.ingest, newKey ?? YOUR_KEY, exampleEvent);
    return { id, shown: code, copied: code };
  });

/** What an event said about email, as the person's record keeps it. */
const SAID: Record<string, string> = {
  'email: agreed': 'app.consent.agreed',
  'email: stopped': 'app.consent.stopped',
  'email: unknown': 'app.consent.unknown',
};

/** An event's name in words: `order_paid` reads "order paid". */
const words = (name: string) => name.replaceAll('_', ' ');

/** A template a flow that is on sends when her product sends `event`, from `since` (C-135). */
export interface SentTemplate {
  id: string;
  name: string;
  /** Its subject and body, where its variables are. */
  text: string;
  fallbacks: Readonly<Record<string, string>>;
  event: string;
  since: string;
}

/**
 * The email an event started that waits (C-135): a variable its template uses that the event
 * didn't carry, that the person and her business don't fill, and that has no fallback.
 */
export function waitsOf(w: Words, e: ProductEvent, sent: readonly SentTemplate[]) {
  const person = personOf(e.who);
  for (const s of sent) {
    if (s.event !== e.name || Date.parse(e.at) < Date.parse(s.since)) continue;
    const missing = namesIn(s.text).find(
      (name) =>
        e.properties[name.replaceAll(' ', '_')] === undefined &&
        person[name] === undefined &&
        name !== 'product' &&
        !(s.fallbacks[name] ?? '').trim(),
    );
    if (missing) {
      return { text: w.t('app.events.waits', { template: s.name, name: missing }), template: s.id };
    }
  }
  return undefined;
}

/**
 * The last events as rows: what happened, whom it was about (a face) and what they said, when,
 * what each carried, and an email it started that waits.
 */
export const rowsOf = (
  w: Words,
  list: readonly ProductEvent[],
  sent: readonly SentTemplate[] = [],
): EventRow[] =>
  list.map((e) => {
    const said = e.consent ? SAID[e.consent] : undefined;
    const waits = waitsOf(w, e, sent);
    return {
      id: e.id,
      name: words(e.name),
      detail: said
        ? w.t('app.events.detail', { who: e.who, state: w.t(said).toLocaleLowerCase(w.locale) })
        : e.who,
      face: { name: e.who },
      time: whenShort(w.locale, e.at, Date.parse(NOW), workspace.timeZone),
      properties: propertyRows(w.t, w.locale, e.properties),
      ...(waits ? { waits } : {}),
    };
  });

/** A flow as Sources reads it: its name, the event that starts it, and whether it is on. */
export interface StartingFlow {
  id: string;
  name: string;
  event?: string;
  on: boolean;
}

/** Her flows as Sources reads them: the event each starts from, and whether it is on. */
export const startingOf = (flows: readonly FlowRec[]): StartingFlow[] =>
  flows.map((f) => ({ id: f.id, name: f.name, event: f.source.event, on: f.status !== 'off' }));

/** Each event name in the last events, newest first, with the flows that are on that it starts. */
export function startsOf(list: readonly ProductEvent[], flows: readonly StartingFlow[]) {
  const names = [...new Set(list.map((e) => e.name))];
  return names.map((name): EventStart => {
    const on = flows.filter((f) => f.on && f.event === name);
    return {
      event: words(name),
      flows: on.map((f) => f.name),
      ...(on[0] ? { flow: on[0].id } : {}),
    };
  });
}

/** A time of day in her workspace's zone ("4:16 AM"). */
export const clock = (locale: string, at: string) =>
  new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: workspace.timeZone }).format(
    Date.parse(at),
  );

/** A person's fields from their name, as her list keeps them. */
const personOf = (full: string): Record<string, string> => {
  const [first = '', ...rest] = full.split(' ');
  return {
    'first name': first,
    'last name': rest.join(' '),
    'full name': full,
    email: `${full.toLowerCase().replace(/[^a-z]+/g, '.')}@example.com`,
  };
};

/** The newest event of this name: the one a template's preview is filled from. */
export const exampleFor = (list: readonly ProductEvent[], name: string) =>
  list.find((e) => e.name === name);

/** The variables written `{like this}` in her words, in order, once each. */
const namesIn = (text: string) => [
  ...new Set([...text.matchAll(/\{([^{}]+)\}/g)].map((m) => (m[1] ?? '').trim())),
];

/**
 * Each variable in her words, filled from the newest `kind` event's own properties first (a space
 * reads an underscore), then its person, then her business; with its fallback, and empty (so a
 * send waits) when it has neither a value nor a fallback. A property an earlier event of the kind
 * carried still says where it comes from.
 */
export function variablesFor(
  w: Words,
  text: string,
  fallbacks: Readonly<Record<string, string>>,
  list: readonly ProductEvent[],
  kind: string,
): TemplateVariable[] {
  const event = exampleFor(list, kind);
  const person = personOf(event?.who ?? '');
  const props = event ? propertyRows(w.t, w.locale, event.properties) : [];
  const sent = new Set(
    list.filter((e) => e.name === kind).flatMap((e) => Object.keys(e.properties).map(words)),
  );
  return namesIn(text).map((name) => {
    const prop = props.find((x) => x.name === name)?.value;
    const value =
      prop ?? person[name] ?? (name === 'product' ? siteProfile.businessName : undefined);
    const source = sent.has(name)
      ? w.t('app.tpl.source.product', { event: words(kind) })
      : person[name] !== undefined
        ? w.t('app.tpl.source.person')
        : value
          ? w.t('app.tpl.source.business')
          : undefined;
    const fallback = fallbacks[name] ?? '';
    return {
      name,
      state: value || fallback.trim() ? 'filled' : 'empty',
      value: value || fallback,
      source: source && value ? w.t('app.tpl.var.line', { source, example: value }) : source,
      fallback,
    };
  });
}

/**
 * What the picker offers: the person's fields, each property her product sent in its last events
 * (its newest value, and the event it came in), and her business; each with an example. Given the
 * event that starts the email (`kind`), what that event carries comes first (`startFirst`).
 */
export function pickerOf(w: Words, list: readonly ProductEvent[], kind?: string): VariableGroup[] {
  const person = personOf(list.find((e) => e.who)?.who ?? '');
  const seen = new Map<string, string>();
  for (const e of list) {
    for (const p of propertyRows(w.t, w.locale, e.properties)) {
      if (!seen.has(p.name))
        seen.set(p.name, w.t('app.tpl.picker.example', { example: p.value, event: words(e.name) }));
    }
  }
  const all: VariableGroup[] = [
    { id: 'person', items: Object.entries(person).map(([name, example]) => ({ name, example })) },
    { id: 'product', items: [...seen].map(([name, example]) => ({ name, example })) },
    { id: 'business', items: [{ name: 'product', example: siteProfile.businessName }] },
  ];
  return kind ? startFirst(w, [startGroupOf(w, list, kind)], all) : all;
}

/**
 * What one of her product's events carries, as the picker's first group (C-135): headed by the
 * start's own words ("When your product sends upgraded"), each name with its newest value and
 * whose it was ("Pro · from Priya Nair").
 */
export function startGroupOf(w: Words, list: readonly ProductEvent[], kind: string): VariableGroup {
  const seen = new Map<string, string>();
  for (const e of list.filter((x) => x.name === kind)) {
    for (const p of propertyRows(w.t, w.locale, e.properties)) {
      if (!seen.has(p.name))
        seen.set(p.name, w.t('app.tpl.picker.fromStart', { example: p.value, who: e.who }));
    }
  }
  return {
    id: 'start',
    label: w.t('app.starts.product', { event: kind }),
    items: [...seen].map(([name, example]) => ({ name, example })),
  };
}

/**
 * The picker with what starts the email first (C-135, C-136): its own names, then the person and
 * her business, which always fill, then what her product sent in other events, under one line that
 * the start doesn't send them, so an email using one would wait. A name the start offers is said
 * once.
 */
export function startFirst(
  w: Words,
  starts: readonly VariableGroup[],
  rest: readonly VariableGroup[],
): VariableGroup[] {
  const first = starts.filter((g) => g.items.length > 0);
  if (first.length === 0) return [...rest];
  const taken = new Set(first.flatMap((g) => g.items.map((x) => x.name)));
  const others = rest.map((g) => ({ ...g, items: g.items.filter((x) => !taken.has(x.name)) }));
  const notSent = others
    .filter((g) => g.id === 'product')
    .map((g) => ({ ...g, note: w.t('app.tpl.picker.notSent') }));
  return [...first, ...others.filter((g) => g.id !== 'product'), ...notSent];
}
