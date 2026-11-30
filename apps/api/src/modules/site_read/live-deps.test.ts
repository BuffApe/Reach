import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { guardedFetch, guardedLookup } from './live-deps.ts';
import { liveReader } from './reader.ts';

/** Ask a lookup the way a connection does. */
const ask = (lookup: ReturnType<typeof guardedLookup>, host: string, all: boolean) =>
  new Promise<{ error: Error | null; address: unknown; family?: number }>((resolve) => {
    lookup(host, { all }, (error, address, family) =>
      resolve({ error, address, ...(family === undefined ? {} : { family }) }),
    );
  });

describe('the connection the guard makes', () => {
  it('connects to public addresses and refuses private ones, for one answer or many', async () => {
    const lookup = guardedLookup(async (host) =>
      host === 'inside.example' ? ['93.184.216.34', '10.0.0.7'] : ['93.184.216.34'],
    );
    expect(await ask(lookup, 'ok.example', false)).toEqual({
      error: null,
      address: '93.184.216.34',
      family: 4,
    });
    expect(await ask(lookup, 'ok.example', true)).toEqual({
      error: null,
      address: [{ address: '93.184.216.34', family: 4 }],
    });
    expect((await ask(lookup, 'inside.example', false)).error?.message).toMatch(/public/);
    expect((await ask(lookup, 'inside.example', true)).error).not.toBeNull();
  });

  it('refuses a name that answers nothing, and passes on a resolver that fails', async () => {
    expect(
      (
        await ask(
          guardedLookup(async () => []),
          'none.example',
          false,
        )
      ).error,
    ).not.toBeNull();
    const broken = guardedLookup(async () => {
      throw new Error('ENOTFOUND');
    });
    expect((await ask(broken, 'gone.example', false)).error?.message).toBe('ENOTFOUND');
  });
});

describe('one request, to a local server (the lookup is the test double)', () => {
  let server: http.Server;
  let base: string;
  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/redirect') {
        res.writeHead(302, { location: '/page', 'set-cookie': 'a=1' }).end();
      } else if (req.url === '/empty') {
        res.writeHead(204).end();
      } else {
        res.writeHead(200, { 'content-type': 'text/html', 'set-cookie': ['a=1', 'b=2'] });
        res.end(`<title>Local</title><p>cookie: ${req.headers.cookie ?? 'none'}</p>`);
      }
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    base = `http://sites.test:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => new Promise<void>((done) => server.close(() => done())));

  // The test's lookup sends the name to the local server, where the real one refuses 127.0.0.1.
  const toLocal = guardedLookup(async () => ['127.0.0.1']);
  const local: ReturnType<typeof guardedLookup> = (_host, options, done) =>
    options.all ? done(null, [{ address: '127.0.0.1', family: 4 }]) : done(null, '127.0.0.1', 4);
  const init = () => ({ signal: AbortSignal.timeout(5_000), headers: { accept: 'text/html' } });

  it('answers with the page, its headers, and no cookies', async () => {
    const response = await guardedFetch(local)(`${base}/page`, init());
    expect(response.status).toBe(200);
    expect(response.headers.get('content-type')).toBe('text/html');
    expect(response.headers.get('set-cookie')).toBeNull();
    expect(await response.text()).toContain('cookie: none');
  });

  it('leaves a redirect for the guard to check, and a body-less answer empty', async () => {
    const redirect = await guardedFetch(local)(`${base}/redirect`, init());
    expect(redirect.status).toBe(302);
    expect(redirect.headers.get('location')).toBe('/page');
    const empty = await guardedFetch(local)(`${base}/empty`, init());
    expect(empty.status).toBe(204);
    expect(empty.body).toBeNull();
  });

  it('is refused by the real guard, which never connects to a local address', async () => {
    await expect(guardedFetch(toLocal)(`${base}/page`, init())).rejects.toThrow();
  });

  it('reads a page through the whole guard when the resolver says it is public', async () => {
    const reader = liveReader({
      resolve: async () => ['93.184.216.34'],
      fetch: guardedFetch(local),
    });
    expect(await reader(`${base}/redirect`)).toContain('Local');
    const refused = liveReader({ resolve: async () => ['127.0.0.1'], fetch: guardedFetch(local) });
    expect(await refused(`${base}/page`)).toBeNull();
  });
});
