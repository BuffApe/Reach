/**
 * Your product's data in every email (C-135), from what Reach really has: her product's last events
 * with what each carried, the flows each event starts, the emails that wait, and a template's variables
 * filled from her product's own newest event (each with its fallback), the picker's names with an
 * example, and whose event the preview reads. Plain functions, so the screens and their tests agree.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getEvents } from 'contacts-extension/contract';
import type { listWaiting } from 'flows-extension/contract';
import {
  type Fallbacks,
  type Known,
  keyOf,
  knownFrom,
  personFields,
  sampleKnown,
  variableRows,
  variablesIn,
} from 'flows-extension/template-page';
import type { EventStart } from './EventsView.tsx';
import { propertyRows } from './events-example.ts';
import type { TemplateVariable, VariableGroup } from './TemplateView.tsx';

export type ProductEvent = RouteOutput<typeof getEvents>['events'][number];
export type Waiting = RouteOutput<typeof listWaiting>['items'][number];

/** What the builders are written with: her language's words and formats. */
export interface Words {
  t: T;
  locale: string;
}

/** An event's name in words: `order_paid` reads "order paid". */
export const words = (name: string) => name.replaceAll('_', ' ');

/** Her product's own events: a test is about nobody and carries nothing. */
const real = (list: readonly ProductEvent[]) => list.filter((e) => !e.test);

/** The newest event of this name: the one a template's preview is filled from. */
export const exampleFor = (list: readonly ProductEvent[], name: string | undefined) =>
  name ? real(list).find((e) => e.name === name) : undefined;

/**
 * The event a template's preview reads: the newest of the kind that starts it; with none, the newest
 * that carries one of its variables, else her newest event at all.
 */
export function previewEvent(
  list: readonly ProductEvent[],
  texts: readonly string[],
  kind?: string,
) {
  const started = exampleFor(list, kind);
  if (started) return started;
  const names = new Set(variablesIn(...texts).map(keyOf));
  const own = real(list);
  return own.find((e) => Object.keys(e.properties).some((k) => names.has(keyOf(k)))) ?? own[0];
}

/** What a preview knows from an event: what it carried, then whose it was, then her business. */
export function knownOf(event: ProductEvent | undefined, business: string): Known {
  if (!event) return sampleKnown(business || undefined);
  return knownFrom({
    data: event.properties,
    person: personFields({ name: event.who, email: event.email }),
    product: business,
  });
}

/** A flow her product starts, as Sources and a template read it: its name, its event, whether it is on. */
export interface StartingFlow {
  id: string;
  name: string;
  event?: string;
  on: boolean;
}

/** Each event name in the last events, newest first, with the flows that are on that it starts. */
export function startsOf(list: readonly ProductEvent[], flows: readonly StartingFlow[]) {
  const names = [...new Set(real(list).map((e) => e.name))];
  return names.map((name): EventStart => {
    const on = flows.filter((f) => f.on && f.event === name);
    return {
      event: words(name),
      flows: on.map((f) => f.name),
      ...(on[0] ? { flow: on[0].id } : {}),
    };
  });
}

/** The email an event started that waits: "Thanks for upgrading waits: no plan", and its template. */
export function waitsOf(w: Words, event: ProductEvent, waiting: readonly Waiting[]) {
  const held = waiting.find((x) => x.event === event.id && x.template);
  if (!held?.template) return undefined;
  return {
    text: w.t('app.events.waits', { template: held.template.name, name: held.name }),
    template: held.template.id,
  };
}

/**
 * Each variable in her words, filled from the example event's own properties first (a space reads an
 * underscore), then its person, then her business; with its fallback, and empty (so a send waits)
 * when it has neither. A property an event of the kind carried says where it comes from.
 */
export function variablesFor(
  w: Words,
  texts: readonly string[],
  fallbacks: Fallbacks,
  known: Known,
  list: readonly ProductEvent[],
  kind?: string,
  /** Where the starting event comes from (C-136): her waitlist's and Stripe's say so. */
  from?: string,
  /** Her product calls it with one call too (C-137): a value it gives comes from that call (C-144). */
  called = false,
): TemplateVariable[] {
  const sent = new Set(
    real(list)
      .filter((e) => !kind || e.name === kind)
      .flatMap((e) => Object.keys(e.properties).map(keyOf)),
  );
  return variableRows(texts, known, fallbacks).map((row) => {
    const origin =
      row.state === 'unknown'
        ? undefined
        : sent.has(keyOf(row.name)) || row.source === 'event'
          ? from && from !== 'product'
            ? w.t(`app.tpl.source.${from}`)
            : called
              ? // Her product's call fills it; a flow's event too when one sends it (C-144).
                w.t(kind ? 'app.tpl.source.eventOrCall' : 'app.tpl.source.call')
              : kind
                ? w.t('app.tpl.source.product', { event: words(kind) })
                : w.t('app.tpl.source.event')
          : row.source
            ? w.t(`app.tpl.source.${row.source}`)
            : undefined;
    const filled = row.state === 'filled' || (row.state === 'empty' && row.fallback !== '');
    return {
      name: row.name,
      state: row.state === 'unknown' ? 'unknown' : filled ? 'filled' : 'empty',
      value: row.value || row.fallback,
      ...(origin
        ? {
            source: row.value
              ? w.t('app.tpl.var.line', { source: origin, example: row.value })
              : origin,
          }
        : {}),
      fallback: row.fallback,
    };
  });
}

/** A person's fields as the picker offers them, with an example from her newest event's person. */
function personGroup(list: readonly ProductEvent[]): VariableGroup {
  const who = real(list).find((e) => e.who);
  const fields = personFields({ name: who?.who ?? '', email: who?.email ?? '' });
  const names = ['first name', 'last name', 'full name', 'email'];
  return {
    id: 'person',
    items: names.map((name) => ({ name, example: fields[name] ?? '' })),
  };
}

/** Each property her product sent in its last events, with its newest value and the event it came in. */
function productGroup(w: Words, list: readonly ProductEvent[]): VariableGroup {
  const seen = new Map<string, string>();
  for (const e of real(list)) {
    for (const p of propertyRows(w.t, w.locale, e.properties)) {
      if (!seen.has(p.name))
        seen.set(p.name, w.t('app.tpl.picker.example', { example: p.value, event: words(e.name) }));
    }
  }
  return { id: 'product', items: [...seen].map(([name, example]) => ({ name, example })) };
}

/**
 * What one of her product's events carries, as the picker's first group: headed by the start's own
 * words ("When your product sends upgraded"), each name with its newest value and whose it was.
 */
export function startGroupOf(
  w: Words,
  list: readonly ProductEvent[],
  kind: string,
  from = 'product',
): VariableGroup {
  const seen = new Map<string, string>();
  for (const e of real(list).filter((x) => x.name === kind)) {
    for (const p of propertyRows(w.t, w.locale, e.properties)) {
      if (!seen.has(p.name)) {
        seen.set(p.name, w.t('app.tpl.picker.fromStart', { example: p.value, who: e.who ?? '' }));
      }
    }
  }
  return {
    id: 'start',
    // Her waitlist's and Stripe's start say where they come from (C-136): "When Stripe says they paid".
    label:
      from === 'product'
        ? w.t('app.starts.product', { event: words(kind) })
        : w.t(`app.starts.${kind}`),
    items: [...seen].map(([name, example]) => ({ name, example })),
  };
}

/**
 * The picker with what starts the email first: its own names, then the person and her business,
 * then what her product sent in other events under a line that the start doesn't send them. A name
 * the start offers is said once.
 */
function startFirst(
  w: Words,
  start: VariableGroup,
  rest: readonly VariableGroup[],
): VariableGroup[] {
  if (start.items.length === 0) return [...rest];
  const taken = new Set(start.items.map((x) => x.name));
  const others = rest.map((g) => ({ ...g, items: g.items.filter((x) => !taken.has(x.name)) }));
  const notSent = others
    .filter((g) => g.id === 'product')
    .map((g) => ({ ...g, note: w.t('app.tpl.picker.notSent') }));
  return [start, ...others.filter((g) => g.id !== 'product'), ...notSent];
}

/**
 * What the picker offers: the person's fields, each property her product sent in its last events,
 * and her business, each with an example; what the starting event carries first when there is one.
 */
export function pickerOf(
  w: Words,
  list: readonly ProductEvent[],
  business: string,
  kind?: string,
  from?: string,
): VariableGroup[] {
  const all: VariableGroup[] = [
    personGroup(list),
    productGroup(w, list),
    { id: 'business', items: [{ name: 'product', example: business }] },
  ];
  return kind ? startFirst(w, startGroupOf(w, list, kind, from), all) : all;
}
