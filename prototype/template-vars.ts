/**
 * Any variable (C-135), in the prototype's app: a name the sample person or event knows fills as
 * before; a property her product sent in its last events fills with its newest value; any other
 * name is allowed and empty, so a send waits unless it has a fallback of its own.
 */
import { lastEvents } from './data/product-data.ts';
import { startExample } from './data/start-flows.ts';
import { sampleData, sourceOf, type VariableSource, variablesOf } from './data/templates.ts';

/** A property in words, as a variable says it: `order_total` reads "order total". */
const inWords = (name: string) => name.replaceAll('_', ' ');

/** Each property her product sent, in words ("order total"), with its newest value. */
const examples = new Map<string, string>();
for (const e of lastEvents) {
  for (const [key, value] of Object.entries(e.properties)) {
    const name = key.replaceAll('_', ' ');
    if (!examples.has(name)) examples.set(name, String(value));
  }
}
// What a flow's start brings (C-136): a waitlist place and the list's name, a payment's plan.
for (const name of ['position', 'waitlist', 'plan', 'order_total']) {
  const x = startExample(name, 'en-US');
  if (x && !examples.has(inWords(name))) examples.set(inWords(name), x.value);
}

/** The variables in her words, in order, once each, with how they would fill; none is refused. */
export const varsOf = (text: string) =>
  variablesOf(text).map((v) => {
    if (v.state !== 'unknown') return v;
    const value = examples.get(v.name);
    return value ? { ...v, state: 'filled' as const, value } : { ...v, state: 'empty' as const };
  });

/** Where a variable's value comes from: the person, an event her product sends, or her business. */
export const sourceFor = (name: string): VariableSource | undefined =>
  sourceOf(name) ?? (examples.has(name) ? 'event' : undefined);

/** Her words filled from the sample, each empty variable with its own fallback; a gap is kept. */
export const fillWith = (text: string, fallback: Readonly<Record<string, string>>): string =>
  text.replace(/\{([^{}]+)\}/g, (all, raw: string) => {
    const name = raw.trim();
    return sampleData[name] || examples.get(name) || fallback[name]?.trim() || all;
  });

/** Fallbacks that say something: an empty one is no fallback. */
export const said = (fallback: Readonly<Record<string, string>>): Record<string, string> =>
  Object.fromEntries(Object.entries(fallback).filter(([, text]) => text.trim() !== ''));
