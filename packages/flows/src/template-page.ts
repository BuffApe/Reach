/**
 * What a template's words do, as plain functions (C-069, C-135): which variables they name, how each
 * would fill, and the words with the values put in. The server fills a real send with them and the app
 * shows a preview with them, so the two always agree. No server, no I/O.
 */
import {
  BUSINESS_FIELDS,
  PERSON_FIELDS,
  SAMPLE,
  VARIABLE_NAME,
  type VariableSource,
} from './template-vocabulary.ts';

export { defaultLine } from './default-line.ts';
export {
  PERSON_FIELDS,
  PURPOSES,
  type Purpose,
  type VariableSource,
} from './template-vocabulary.ts';

/** What a variable would do: it has a value, it has none, or its name can't be a variable. */
export type VariableState = 'filled' | 'empty' | 'unknown';

/** A value as her product sent it: text, a number kept as one, or yes or no. */
export type Value = string | number | boolean;

export interface VariableRow {
  name: string;
  state: VariableState;
  /** What it is filled with; empty when it has no value. */
  value: string;
  /** Where its value comes from; none when it has no value. */
  source: VariableSource | undefined;
  /** Her word for it when it is empty; empty when she gave none. */
  fallback: string;
}

/** One value a variable can fill with, and where it came from. */
export interface Filled {
  value: string;
  source: VariableSource;
}

/** What is known for a send or a preview, by variable name (lower case, one space between words). */
export type Known = ReadonlyMap<string, Filled>;

/** Her word for each variable that is empty, by its name as she wrote it. */
export type Fallbacks = Readonly<Record<string, string>>;

const VARIABLE = /\{([^{}]+)\}/g;

/** A name as it is looked up: `{Order  total}` and `order_total` both read `order total`. */
export const keyOf = (name: string) =>
  name.trim().replaceAll('_', ' ').replace(/\s+/g, ' ').toLowerCase();

/** Whether a name can be a variable: letters, digits and spaces, up to 40 (C-135). */
export const isVariableName = (name: string) => VARIABLE_NAME.test(name.trim());

/** The variables written in some words as `{name}`, in order, once each. */
export function variablesIn(...texts: readonly string[]): string[] {
  const names = texts.flatMap((text) =>
    [...text.matchAll(VARIABLE)].map((found) => (found[1] ?? '').trim()),
  );
  return [...new Set(names)];
}

/** A value as words in an email: a number as her product sent it, yes or no as `yes` or `no`. */
const asText = (value: Value): string =>
  typeof value === 'boolean' ? (value ? 'yes' : 'no') : String(value);

/**
 * What a send or a preview knows, in the order a variable fills (C-135): the run's data (a space
 * reads an underscore, so `{order total}` reads `order_total`), then the person's fields, then her
 * business (`{product}`). An empty value is no value.
 */
export function knownFrom(given: {
  data?: Readonly<Record<string, Value | null | undefined>>;
  person?: Readonly<Partial<Record<string, string | null | undefined>>>;
  product?: string | null | undefined;
}): Known {
  const known = new Map<string, Filled>();
  const put = (name: string, value: Value | null | undefined, source: VariableSource) => {
    const text = value === null || value === undefined ? '' : asText(value).trim();
    if (text !== '' && !known.has(keyOf(name))) known.set(keyOf(name), { value: text, source });
  };
  for (const [name, value] of Object.entries(given.data ?? {})) put(name, value, 'event');
  for (const name of PERSON_FIELDS) put(name, given.person?.[name], 'person');
  for (const name of BUSINESS_FIELDS) put(name, given.product, 'business');
  return known;
}

/** The person's fields from what `contacts` says of them: their name split, and their email. */
export function personFields(person: {
  name?: string | null;
  email?: string | null;
  company?: string | null;
}): Partial<Record<string, string>> {
  const full = (person.name ?? '').trim();
  const [first = '', ...rest] = full.split(/\s+/);
  return {
    'first name': first,
    'last name': rest.join(' '),
    'full name': full,
    email: person.email ?? '',
    company: person.company ?? '',
  };
}

/** Her word for a variable, by any way of writing its name. */
const fallbackOf = (fallbacks: Fallbacks, name: string) =>
  Object.entries(fallbacks)
    .find(([key]) => keyOf(key) === keyOf(name))?.[1]
    ?.trim() ?? '';

/** Each variable in the words: its value or none, where it comes from, and her word for it. */
export function variableRows(
  texts: readonly string[],
  known: Known,
  fallbacks: Fallbacks = {},
): VariableRow[] {
  return variablesIn(...texts).map((name) => {
    const fallback = fallbackOf(fallbacks, name);
    if (!isVariableName(name)) {
      return { name, state: 'unknown', value: '', source: undefined, fallback };
    }
    const found = known.get(keyOf(name));
    return {
      name,
      state: found ? 'filled' : 'empty',
      value: found?.value ?? '',
      source: found?.source,
      fallback,
    };
  });
}

/**
 * The words with each variable put in. An empty one takes her word for it (its fallback); with none,
 * `otherwise` when given, else it is left as written, as is a name that can't be a variable.
 */
export function fill(
  text: string,
  known: Known,
  fallbacks: Fallbacks = {},
  otherwise = '',
): string {
  return text.replace(VARIABLE, (all, raw: string) => {
    if (!isVariableName(raw)) return all;
    return known.get(keyOf(raw))?.value || fallbackOf(fallbacks, raw) || otherwise || all;
  });
}

/** The first variable that would hold a send: a name that can't be one, else one with no value and no fallback. */
export function heldBy(
  texts: readonly string[],
  known: Known,
  fallbacks: Fallbacks = {},
): { name: string; state: 'empty' | 'unknown' } | undefined {
  const held = variableRows(texts, known, fallbacks).find(
    (row) => row.state === 'unknown' || (row.state === 'empty' && row.fallback === ''),
  );
  return held && held.state !== 'filled' ? { name: held.name, state: held.state } : undefined;
}

/**
 * Only the fallbacks of the variables in the words, each trimmed, an empty one left out: what a
 * version keeps.
 */
export function keptFallbacks(texts: readonly string[], fallbacks: Fallbacks): Fallbacks {
  const names = variablesIn(...texts);
  return Object.fromEntries(
    names.flatMap((name) => {
      const word = fallbackOf(fallbacks, name);
      return word ? [[name, word]] : [];
    }),
  );
}

/**
 * What a test send fills with: a made-up person and event, and the business's own name when it is
 * known. Each says where it comes from as a real one would: the person's from the person, `{product}`
 * from the business, the rest from the event.
 */
export function sampleKnown(business?: string): Known {
  const sample: Record<string, string> = { ...SAMPLE, ...(business ? { product: business } : {}) };
  const of = (names: readonly string[]) =>
    Object.fromEntries(Object.entries(sample).filter(([name]) => names.includes(name)));
  const own = [...PERSON_FIELDS, ...BUSINESS_FIELDS] as readonly string[];
  return knownFrom({
    data: Object.fromEntries(Object.entries(sample).filter(([name]) => !own.includes(name))),
    person: of(PERSON_FIELDS),
    product: sample.product,
  });
}

/** A person's first name: the first word of their name, or nothing when they have none. */
export const firstNameOf = (name: string | null | undefined): string =>
  (name ?? '').trim().split(/\s+/)[0] ?? '';
