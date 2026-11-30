import type { SplitFamily } from './vocabulary.ts';

/**
 * Keeping a provider for some inboxes (C-117): the route she pastes at the provider names only the
 * addresses that come to Reach, and the test address. Any other address stays answered by the
 * provider, so nothing is dropped silently and Reach never receives the domain's spam to made-up
 * addresses.
 */

const special = /[.*+?^${}()|[\]\\]/g;

/** An address as its part before the @, the way a line names it: `maya@` and `maya` are one. */
export const localOf = (address: string) => address.trim().toLowerCase().replace(/@.*$/, '');

/**
 * What to paste at the provider: only the addresses that come here, and the test address. Google and
 * Microsoft take one pattern; Zoho takes the addresses as a list.
 */
export function routeText(family: SplitFamily, coming: readonly string[], test: string): string {
  const at = test.indexOf('@');
  const domain = test.slice(at + 1);
  const locals = [...coming.map(localOf), test.slice(0, at)];
  if (family === 'zoho') return locals.map((l) => `${l}@${domain}`).join(', ');
  const names = locals.map((l) => l.replace(special, '\\$&')).join('|');
  return `^(${names})@${domain.replace(special, '\\$&')}$`;
}
