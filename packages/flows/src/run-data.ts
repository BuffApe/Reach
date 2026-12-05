/**
 * A run's data (C-135): what started it. A run her product's event started carries the event's
 * properties, as sent (a number keeps its type), and `event`, its ID; a run a member or a package
 * started keeps the small values it was given. Reach keeps a few words of its own there too.
 */

/** One value in a run's data: text, a number, or yes or no. */
export type RunValue = string | number | boolean;
export type RunData = Record<string, RunValue>;

/**
 * Reach's own keys in a run's data: the event's ID and the playbooks' marks. They are never a fact a
 * template fills with, and a starter can't set the marks (`startRun` drops them).
 */
export const OWN_KEYS = [
  'event',
  'welcome',
  'nudge',
  'welcomePlan',
  'waitWhy',
  'investor',
  'round',
  'zone',
] as const;

/** The marks only Reach sets: a starter's data never carries them in. */
export const MARKS = ['welcome', 'nudge', 'welcomePlan', 'waitWhy'] as const;

/** The facts in a run's data a template fills from: everything but Reach's own keys. */
export const dataFacts = (data: Readonly<RunData>): RunData =>
  Object.fromEntries(
    Object.entries(data).filter(([key]) => !(OWN_KEYS as readonly string[]).includes(key)),
  );

/** The data as text, for what reads it as words (a time trigger's dates). */
export const wordsOf = (data: Readonly<RunData>): Record<string, string> =>
  Object.fromEntries(Object.entries(data).map(([key, value]) => [key, String(value)]));

/** A value as a step compares it: `when.equals` is text, so a number reads as its digits. */
export const asWords = (value: RunValue | undefined): string | undefined =>
  value === undefined ? undefined : String(value);
