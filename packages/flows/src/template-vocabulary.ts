/** The words of templates (C-069): what a template is for, and the variables it may fill. */

/** What a template is for. A transactional one is marked for the gate (no marketing consent, a preferences link). */
export const PURPOSES = ['sales', 'newsletter', 'transactional', 'support', 'updates'] as const;
export type Purpose = (typeof PURPOSES)[number];

/** Where a variable's value comes from: the event her product sent (the run's data), the person, or her business. */
export type VariableSource = 'person' | 'event' | 'business';

/**
 * A variable's name, written `{like this}` (C-135): letters, digits and spaces, up to 40. Any such
 * name is a variable; anything else (`{order-total}`, a sentence) is refused when the template is saved.
 */
export const VARIABLE_NAME = /^[A-Za-z0-9 ]{1,40}$/;

/** The person's fields a variable fills from, after the run's data: `company` when `contacts` has one. */
export const PERSON_FIELDS = ['first name', 'last name', 'full name', 'email', 'company'] as const;
export type PersonField = (typeof PERSON_FIELDS)[number];

/** Her business's own, last: `{product}` is its name. */
export const BUSINESS_FIELDS = ['product'] as const;

/**
 * The six variables of C-069, which keep working: what a test send and a preview with no event of hers
 * fill with, a made-up person and event. Empty means "no value".
 */
export const SAMPLE: Readonly<Record<string, string>> = {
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
/** How many variables one version keeps a fallback for. */
export const FALLBACKS_MAX = 50;
export const MAX_TEMPLATES = 500;
