import { lookup as dnsLookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP, type LookupFunction } from 'node:net';
import { Readable } from 'node:stream';
import { isPublicAddress } from './address.ts';
import type { FetchDeps } from './guarded-fetch.ts';

type Resolve = FetchDeps['resolve'];

/** Every address a name points to, from the system's resolver. */
export const resolveHost: Resolve = async (host) =>
  (await dnsLookup(host, { all: true })).map(({ address }) => address);

/**
 * The lookup a connection uses to reach a host. It is the connection's own, so what was checked is
 * what is connected to: a name that answers a public address to the check and a private one to
 * the connection (DNS rebinding) is refused here, as a private address always is.
 */
export function guardedLookup(resolve: Resolve): LookupFunction {
  return (host, options, done) => {
    resolve(host).then(
      (addresses) => {
        if (addresses.length === 0 || !addresses.every(isPublicAddress)) {
          done(new Error('That address is not a public one.'), []);
          return;
        }
        const found = addresses.map((address) => ({ address, family: isIP(address) }));
        if (options.all) done(null, found);
        else done(null, found[0]?.address ?? '', found[0]?.family);
      },
      (error: Error) => done(error, []),
    );
  };
}

/** Statuses a response may not carry a body with. */
const EMPTY = new Set([204, 205, 304]);

/**
 * One GET over `node:http(s)` with the guarded lookup, no cookies kept and redirects left to the
 * caller (`readPage` checks each one). `lookup` is a parameter so a test can reach a local server.
 */
export function guardedFetch(lookup: LookupFunction): FetchDeps['fetch'] {
  return (url, { signal, headers }) =>
    new Promise<Response>((resolve, reject) => {
      const target = new URL(url);
      const request = (target.protocol === 'https:' ? https : http).request(
        target,
        // No agent: a new connection for every request, so each one goes through the guarded
        // lookup and nothing (a socket, a cookie) is kept between reads.
        { method: 'GET', headers, lookup, signal, agent: false },
        (res) => {
          const answer = new Headers();
          for (const [name, value] of Object.entries(res.headers)) {
            if (name === 'set-cookie' || value === undefined) continue;
            answer.set(name, Array.isArray(value) ? value.join(', ') : value);
          }
          const status = res.statusCode ?? 0;
          const body = EMPTY.has(status) ? null : (Readable.toWeb(res) as ReadableStream);
          resolve(new Response(body, { status, headers: answer }));
        },
      );
      request.on('error', reject);
      request.end();
    });
}

/** What the live reader uses: the system's resolver, and connections that re-check where they go. */
export const liveDeps: FetchDeps = {
  resolve: resolveHost,
  fetch: guardedFetch(guardedLookup(resolveHost)),
};
