/**
 * The invitation's token (C-124): BuffCore adds it to the link after a `#`, so it never goes to a
 * server. The page reads it from the address and keeps it for the tab, because signing in with
 * Google or Apple leaves the page and comes back to it without the `#`. A token is 64 hex digits.
 */
const TOKEN = /^[a-f0-9]{64}$/;
const KEY = 'reach.join';

/** The token in the address, else the one kept for this tab; null when there is none. */
export function readToken(
  hash: string = typeof window === 'undefined' ? '' : window.location.hash,
): string | null {
  const fromAddress = hash.replace(/^#/, '');
  if (TOKEN.test(fromAddress)) {
    try {
      window.sessionStorage.setItem(KEY, fromAddress);
    } catch {
      // Private windows can refuse storage; the address still has it for this visit.
    }
    return fromAddress;
  }
  try {
    const kept = window.sessionStorage.getItem(KEY);
    return kept && TOKEN.test(kept) ? kept : null;
  } catch {
    return null;
  }
}

/** It was used or refused: neither is tried again from this tab. */
export function forgetToken(): void {
  try {
    window.sessionStorage.removeItem(KEY);
  } catch {
    // Nothing was kept.
  }
}
