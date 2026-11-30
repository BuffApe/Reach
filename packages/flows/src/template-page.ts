/**
 * What a template's words do, as plain functions (C-069): which variables they name, how each would
 * fill, and the words with the values put in. The server fills a real send with them and the app
 * shows a preview with them, so the two always agree. No server, no I/O.
 */
import {
  SAMPLE,
  VARIABLES,
  type VariableName,
  type VariableSource,
} from './template-vocabulary.ts';

export {
  PURPOSES,
  type Purpose,
  type VariableName,
  type VariableSource,
} from './template-vocabulary.ts';

/** What a variable would do: it has a value, it has none, or no variable has that name. */
export type VariableState = 'filled' | 'empty' | 'unknown';

export interface VariableRow {
  name: string;
  state: VariableState;
  /** What it is filled with; empty when it has no value. */
  value: string;
  /** Where its value comes from; none for a name no variable has. */
  source: VariableSource | undefined;
}

/** The values a send or a preview fills with, by variable name; a name with no entry has no value. */
export type Values = Readonly<Record<string, string | undefined>>;

const VARIABLE = /\{([^{}]+)\}/g;

const isKnown = (name: string): name is VariableName => Object.hasOwn(VARIABLES, name);

/** Where a variable's value comes from, or nothing for a name no variable has. */
export const sourceOf = (name: string): VariableSource | undefined =>
  isKnown(name) ? VARIABLES[name] : undefined;

/** The variables written in some words as `{name}`, in order, once each. */
export function variablesIn(...texts: readonly string[]): string[] {
  const names = texts.flatMap((text) =>
    [...text.matchAll(VARIABLE)].map((found) => (found[1] ?? '').trim()),
  );
  return [...new Set(names)];
}

/** Each variable in the words, and whether it would be filled, be empty or is not a variable at all. */
export function variableRows(texts: readonly string[], values: Values): VariableRow[] {
  return variablesIn(...texts).map((name) => {
    const source = sourceOf(name);
    const value = source ? (values[name] ?? '') : '';
    const state: VariableState = !source ? 'unknown' : value === '' ? 'empty' : 'filled';
    return { name, state, value, source };
  });
}

/**
 * The words with each variable put in. An empty one takes the owner's word for it (`fallback`) when she
 * has given one; otherwise, and for a name that is no variable, it is left as written.
 */
export function fill(text: string, values: Values, fallback = ''): string {
  const word = fallback.trim();
  return text.replace(VARIABLE, (all, raw: string) => {
    const name = raw.trim();
    if (!isKnown(name)) return all;
    return values[name] || word || all;
  });
}

/** The first variable that would hold a send: a name that is no variable, else one with no value and no word. */
export function heldBy(
  texts: readonly string[],
  values: Values,
  fallback = '',
): { name: string; state: 'empty' | 'unknown' } | undefined {
  const word = fallback.trim();
  const held = variableRows(texts, values).find(
    (row) => row.state === 'unknown' || (row.state === 'empty' && word === ''),
  );
  return held && held.state !== 'filled' ? { name: held.name, state: held.state } : undefined;
}

/** What a preview fills with: a made-up person and event, and the business's own name when it is known. */
export function sampleValues(business?: string): Values {
  return { ...SAMPLE, ...(business ? { product: business } : {}) };
}

/** A person's first name: the first word of their name, or nothing when they have none. */
export const firstNameOf = (name: string | null | undefined): string =>
  (name ?? '').trim().split(/\s+/)[0] ?? '';
