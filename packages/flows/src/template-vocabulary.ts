/** The words of templates (C-069): what a template is for, and the variables it may fill. */

/** What a template is for. A transactional one is marked for the gate (no marketing consent, a preferences link). */
export const PURPOSES = ['sales', 'newsletter', 'transactional', 'support', 'updates'] as const;
export type Purpose = (typeof PURPOSES)[number];

/** Where a variable's value comes from: the person's record, the event her product sent, or her site profile. */
export type VariableSource = 'person' | 'event' | 'business';

/**
 * The variables a template may use, written `{first name}`, and where each comes from. A value the
 * event carries (the run's data) wins over the person's record or her profile, so her product can
 * say `{plan name}` for one order. Any other name is refused when the template is saved.
 */
export const VARIABLES = {
  'first name': 'person',
  'plan name': 'person',
  'order total': 'event',
  'reset link': 'event',
  code: 'event',
  product: 'business',
} as const satisfies Record<string, VariableSource>;
export type VariableName = keyof typeof VARIABLES;

/** What a preview fills a variable with: a made-up person and event. Empty means "no value". */
export const SAMPLE: Record<VariableName, string> = {
  'first name': 'Dana',
  'plan name': '',
  'order total': '$24.00',
  'reset link': 'https://example.com/reset/k7Qm',
  code: '482913',
  product: 'Your business',
};

/** How long a template's words may be, and how many it may have: so a page and a run stay small. */
export const SUBJECT_MAX = 300;
export const BODY_MAX = 100_000;
export const NAME_MAX = 120;
export const FALLBACK_MAX = 100;
export const MAX_TEMPLATES = 500;
