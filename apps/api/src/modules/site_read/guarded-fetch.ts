import { isIP } from 'node:net';
import { isPublicAddress } from './address.ts';
import { pageText } from './page-text.ts';

/** Why a page could not be read. The person is only told it couldn't be; the reason is for tests and logs. */
export type Refusal =
  | 'invalid'
  | 'scheme'
  | 'credentials'
  | 'private'
  | 'redirects'
  | 'status'
  | 'not-text'
  | 'failed';

export type PageRead = { ok: true; text: string } | { ok: false; reason: Refusal };

/** What the guard needs from the outside, so a test brings its own. */
export interface FetchDeps {
  /** Every address a name points to. */
  resolve: (host: string) => Promise<string[]>;
  /** One request, with its signal; the guard handles redirects itself, so it must not follow them. */
  fetch: (
    url: string,
    init: { signal: AbortSignal; headers: Record<string, string> },
  ) => Promise<Response>;
}

export interface Limits {
  /** The whole read, redirects and body included. */
  timeoutMs: number;
  redirects: number;
  /** Bytes read from a page; the rest is left. */
  maxBytes: number;
}

export const LIMITS: Limits = { timeoutMs: 10_000, redirects: 5, maxBytes: 1_048_576 };

const HEADERS = {
  accept: 'text/html,text/plain;q=0.9',
  'user-agent': 'BuffApeReach/1.0 (reading a website its owner asked us to read)',
};
const REDIRECT = new Set([301, 302, 303, 307, 308]);
const TEXT = /^(?:text\/|application\/xhtml\+xml)/i;

/** What she typed, as an address: no scheme means https. */
export function normalizeUrl(input: string): URL | null {
  const typed = input.trim();
  if (!typed) return null;
  try {
    return new URL(/^[a-z][a-z\d+.-]*:\/\//i.test(typed) ? typed : `https://${typed}`);
  } catch {
    return null;
  }
}

/** Whether this address may be fetched at all: its scheme, credentials and where its name points. */
async function check(url: URL, deps: FetchDeps): Promise<Refusal | null> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'scheme';
  if (url.username || url.password) return 'credentials';
  const host = url.hostname.replace(/^\[|\]$/g, '');
  const addresses = isIP(host) ? [host] : await deps.resolve(host);
  if (addresses.length === 0 || !addresses.every(isPublicAddress)) return 'private';
  return null;
}

/** At most `maxBytes` of the body as text; the rest is never read. */
async function readBody(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return '';
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (size < maxBytes) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    size += value.byteLength;
  }
  await reader.cancel().catch(() => undefined);
  const bytes = Buffer.concat(chunks).subarray(0, maxBytes);
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

/**
 * A business's own web page as text, from an address a person gave. It follows these rules, and
 * refuses the page when any fails: http and https only, no credentials in the address; the name
 * must point only at public addresses, checked again at every redirect; a time
 * limit on the whole read and a limit on the size; text only; no cookies are sent or kept.
 */
export async function readPage(
  input: string,
  deps: FetchDeps,
  limits: Limits = LIMITS,
): Promise<PageRead> {
  let url = normalizeUrl(input);
  if (!url) return { ok: false, reason: 'invalid' };
  const signal = AbortSignal.timeout(limits.timeoutMs);
  try {
    for (let hop = 0; hop <= limits.redirects; hop++) {
      const refused = await check(url, deps);
      if (refused) return { ok: false, reason: refused };
      const response = await deps.fetch(url.href, { signal, headers: HEADERS });
      if (REDIRECT.has(response.status)) {
        await response.body?.cancel().catch(() => undefined);
        const next = response.headers.get('location');
        if (!next) return { ok: false, reason: 'failed' };
        // A redirect's address may be relative; it meets every rule again at the top of the loop.
        url = new URL(next, url);
        continue;
      }
      if (!response.ok) return { ok: false, reason: 'status' };
      const type = response.headers.get('content-type') ?? '';
      if (!TEXT.test(type)) return { ok: false, reason: 'not-text' };
      const text = pageText(await readBody(response, limits.maxBytes), type);
      return text ? { ok: true, text } : { ok: false, reason: 'not-text' };
    }
    return { ok: false, reason: 'redirects' };
  } catch {
    // A timeout, a refused connection, a name that doesn't exist: the page can't be read.
    return { ok: false, reason: 'failed' };
  }
}
