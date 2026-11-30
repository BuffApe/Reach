/**
 * A mail record as DNS answers it, and who it belongs to (C-101). An MX's value is its priority and
 * its host, `1 smtp.google.com`, the way Amazon SES's own records are given.
 */

import type { SplitFamily } from './vocabulary.ts';

/** A DNS answer in the form it is compared in: no case, no trailing dot, no quotes, one space. */
export const plain = (value: string) =>
  value.trim().replace(/^"|"$/g, '').replace(/\.$/, '').toLowerCase().replace(/\s+/g, ' ');

/** The host an MX record points to: what follows its priority. */
export const mxHost = (value: string) => plain(value).replace(/^\d+ /, '');

/** An MX value as its parts: the priority (null when it has none) and the host. */
export function splitMx(value: string): { priority: number | null; host: string } {
  const [first = '', ...rest] = plain(value).split(' ');
  return /^\d+$/.test(first) && rest.length > 0
    ? { priority: Number(first), host: rest.join(' ') }
    : { priority: null, host: plain(value) };
}

/** The hosts mail goes to at the big providers, by what ends them. */
const PROVIDERS: readonly [RegExp, string][] = [
  [/(^|\.)(google|googlemail)\.com$/, 'Google Workspace'],
  [/(^|\.)mail\.protection\.outlook\.com$/, 'Microsoft 365'],
  [/(^|\.)zoho\.(com|eu|in|com\.au|jp)$/, 'Zoho Mail'],
  [/(^|\.)messagingengine\.com$/, 'Fastmail'],
  [/(^|\.)mail\.icloud\.com$/, 'iCloud Mail'],
  [/(^|\.)(protonmail\.ch|proton\.me)$/, 'Proton Mail'],
];

/**
 * Whose steps a provider follows in its admin when she keeps it for some inboxes (C-117): the
 * family of a provider by its name, as `providerOf` says it. Undefined for any other provider.
 */
export function familyOf(provider: string | null | undefined): SplitFamily | undefined {
  return (
    { 'Google Workspace': 'google', 'Microsoft 365': 'microsoft', 'Zoho Mail': 'zoho' } as const
  )[provider as 'Google Workspace'];
}

/** Amazon SES's own receiving hosts: Reach's, never somebody else's mail. */
const RECEIVES_AT_REACH = /^inbound-smtp\.[a-z0-9-]+\.amazonaws\.com$/;

/** Whether an MX value points to where Amazon SES receives, which is where Reach's mail comes in. */
export const isReachMx = (value: string) => RECEIVES_AT_REACH.test(mxHost(value));

/**
 * Who gets the mail the records say, by name: the provider all of them point to, or null when it is
 * not one Reach knows (the screen then says "your mail provider"). Older Google Workspace sets have
 * five records and Zoho three: each is a host of the same provider.
 */
export function providerOf(values: readonly string[]): string | null {
  const names = values.map((value) => {
    const host = mxHost(value);
    return PROVIDERS.find(([pattern]) => pattern.test(host))?.[1] ?? null;
  });
  const [first] = names;
  return first && names.every((name) => name === first) ? first : null;
}
