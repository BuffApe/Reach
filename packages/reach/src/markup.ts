/**
 * The markup on what a provider charges us (Q19): every price is the provider's cost plus this many
 * percent. Each package keeps its own copy, because extensions don't import one another; a test in
 * `apps/api` pins the copies in `flows`, `channels` and `reach` equal. The app reads this one.
 */
export const MARKUP_PERCENT = 20;
