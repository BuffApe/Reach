/** How a checkout stands: waiting for the payment, paid, or not going to be (failed, canceled, expired). */
export const STATUSES = ['open', 'paid', 'failed'] as const;
export type Status = (typeof STATUSES)[number];

/**
 * Who takes the payment. Only the simulator has an adapter; `stripe` is reserved for C-094, so adding
 * it needs no migration (the column's check holds both).
 */
export const PROVIDERS = ['simulator', 'stripe'] as const;
export type ProviderKind = (typeof PROVIDERS)[number];

/** A path in the app the provider sends the person back to: never another site. */
export const RETURN_PATH = /^\/(?![/\\])[^\s]*$/;

/** What a checkout is for, by its owner's key: lowercase words, digits, dots, dashes and underscores. */
export const REFERENCE = /^[a-z0-9_.-]{1,64}$/;
