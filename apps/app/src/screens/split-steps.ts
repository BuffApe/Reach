/**
 * Keeping a provider for some inboxes (C-117): each provider's steps, in the order that never
 * bounces mail. The route comes first and names only the addresses that come here and the test
 * address, so the test mail proves it while every address still gets its mail at the provider.
 * Freeing those addresses up there is last: their mail comes here as soon as they are removed.
 */
import type { SplitFamily } from './SplitDelivery.tsx';

/** One step's job: Reach as a mail server (Microsoft: a connector), the route, Internal relay, freeing up. */
export type StepKey = 'host' | 'route' | 'relay' | 'free';

/** Google and Zoho: the host, then the route. Microsoft: the connector, a rule to it, then Internal relay. */
export const STEPS: Record<SplitFamily, readonly StepKey[]> = {
  google: ['host', 'route', 'free'],
  microsoft: ['host', 'route', 'relay', 'free'],
  zoho: ['host', 'route', 'free'],
};

/** The last step before the test mail: once it is done, the route is whole. */
export const testStepOf = (family: SplitFamily) => STEPS[family].length - 2;

/** Freeing up the addresses that come here: the last step, opened once the test came through. */
export const freeStepOf = (family: SplitFamily) => STEPS[family].length - 1;

/** The step that saves the route (Microsoft: the rule), counted from 1 as the screen numbers it. */
export const ruleStepOf = (family: SplitFamily) => STEPS[family].indexOf('route') + 1;

/**
 * When the addresses' mail moves, said above the steps. Google's and Zoho's route takes only mail
 * the provider doesn't deliver itself, so it moves at the last step, once they are freed up.
 * Microsoft's rule redirects as soon as it is saved, so there it moves at that step.
 */
export const stillKeyOf = (family: SplitFamily) =>
  family === 'microsoft' ? 'app.split.still.microsoft' : 'app.split.still';

/** Freeing up's words: at Microsoft the mail already comes here by the rule, so only the clean-up is left. */
export const freeBodyKeyOf = (family: SplitFamily) =>
  family === 'microsoft' ? 'app.split.free.body.microsoft' : 'app.split.free.body';

/**
 * The failed test's fix is in a step (from 0): the host she pasted when nothing came at all, or
 * what passes mail on when the provider sent it back (Microsoft: Internal relay; else the route).
 */
export function fixStep(family: SplitFamily, why: 'returned' | 'silent'): number {
  const key: StepKey = why === 'silent' ? 'host' : family === 'microsoft' ? 'relay' : 'route';
  return STEPS[family].indexOf(key);
}

const special = /[.*+?^${}()|[\]\\]/g;

/**
 * What the route names, to paste at the provider: only the addresses that come here, and the test
 * address. Google and Microsoft take one pattern; Zoho takes the addresses as a list.
 */
export function routeText(family: SplitFamily, coming: readonly string[], test: string): string {
  const at = test.indexOf('@');
  const domain = test.slice(at + 1);
  const locals = [...coming.map((a) => a.replace(/@$/, '')), test.slice(0, at)];
  if (family === 'zoho') return locals.map((l) => `${l}@${domain}`).join(', ');
  const names = locals.map((l) => l.replace(special, '\\$&')).join('|');
  return `^(${names})@${domain.replace(special, '\\$&')}$`;
}
