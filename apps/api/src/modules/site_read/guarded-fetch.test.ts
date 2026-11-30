import { describe, expect, it, vi } from 'vitest';
import { type FetchDeps, LIMITS, normalizeUrl, readPage } from './guarded-fetch.ts';

const PUBLIC = '93.184.216.34';

const html = (body: string, init: ResponseInit = {}) =>
  new Response(body, {
    status: 200,
    headers: { 'content-type': 'text/html; charset=utf-8' },
    ...init,
  });

/** The outside world, faked: names and their addresses, and what each address answers. */
function world(
  pages: Record<string, () => Response | Promise<Response>>,
  names: Record<string, string[]> = {},
) {
  const requested: string[] = [];
  const deps: FetchDeps = {
    resolve: vi.fn(async (host: string) => {
      const found = names[host] ?? [PUBLIC];
      if (found.length === 1 && found[0] === 'nxdomain') throw new Error('ENOTFOUND');
      return found;
    }),
    fetch: vi.fn(async (url: string) => {
      requested.push(url);
      const page = pages[url];
      if (!page) throw new Error(`nothing at ${url}`);
      return page();
    }),
  };
  return { deps, requested };
}

describe('what she typed', () => {
  it('adds https when there is no scheme, and refuses what is not an address', () => {
    expect(normalizeUrl(' lumennotes.example/about ')?.href).toBe(
      'https://lumennotes.example/about',
    );
    expect(normalizeUrl('http://lumennotes.example')?.protocol).toBe('http:');
    expect(normalizeUrl('')).toBeNull();
    expect(normalizeUrl('https://')).toBeNull();
    expect(normalizeUrl('not an address')).toBeNull();
  });
});

describe('reading a page', () => {
  it('reads a public page as text and sends no cookies or credentials', async () => {
    const { deps } = world({
      'https://lumennotes.example/': () =>
        html('<title>Lumen</title><p>Notes that sort themselves</p>'),
    });
    const page = await readPage('lumennotes.example', deps);
    expect(page).toEqual({ ok: true, text: expect.stringContaining('Notes that sort themselves') });
    const init = vi.mocked(deps.fetch).mock.calls[0]?.[1];
    expect(Object.keys(init?.headers ?? {}).map((name) => name.toLowerCase())).not.toContain(
      'cookie',
    );
    expect(Object.keys(init?.headers ?? {}).map((name) => name.toLowerCase())).not.toContain(
      'authorization',
    );
  });

  it.each([
    ['ftp://lumennotes.example/', 'scheme'],
    ['file:///etc/passwd', 'scheme'],
    ['https://user:secret@lumennotes.example/', 'credentials'],
    ['not an address', 'invalid'],
  ])('refuses %s before any request', async (input, reason) => {
    const { deps } = world({});
    expect(await readPage(input, deps)).toEqual({ ok: false, reason });
    expect(deps.fetch).not.toHaveBeenCalled();
  });

  it.each([
    'http://127.0.0.1/',
    'http://localhost/',
    'http://10.0.0.8/',
    'http://169.254.169.254/latest/meta-data/',
    'http://[::1]/',
    'http://[::ffff:127.0.0.1]/',
    'http://2130706433/',
    'http://0x7f.1/',
  ])('refuses the private, loopback or link-local address %s', async (input) => {
    const { deps } = world({}, { localhost: ['127.0.0.1', '::1'] });
    expect(await readPage(input, deps)).toEqual({ ok: false, reason: 'private' });
    expect(deps.fetch).not.toHaveBeenCalled();
  });

  it('refuses a name that points at any private address, even beside a public one', async () => {
    const { deps } = world({}, { 'sneaky.example': [PUBLIC, '10.1.2.3'] });
    expect(await readPage('sneaky.example', deps)).toEqual({ ok: false, reason: 'private' });
    expect(deps.fetch).not.toHaveBeenCalled();
  });

  it('says it cannot be read when the name does not exist or the connection fails', async () => {
    const missing = world({}, { 'gone.example': ['nxdomain'] });
    expect(await readPage('gone.example', missing.deps)).toEqual({ ok: false, reason: 'failed' });
    const refused = world({});
    expect(await readPage('down.example', refused.deps)).toEqual({ ok: false, reason: 'failed' });
  });

  it('follows a redirect, a relative one too, and checks where each one goes', async () => {
    const { deps, requested } = world({
      'https://old.example/': () =>
        new Response(null, { status: 301, headers: { location: 'https://www.new.example/home' } }),
      'https://www.new.example/home': () =>
        new Response(null, { status: 302, headers: { location: '/welcome' } }),
      'https://www.new.example/welcome': () => html('<p>Welcome to the new site</p>'),
    });
    expect(await readPage('old.example', deps)).toEqual({
      ok: true,
      text: 'Welcome to the new site',
    });
    expect(requested).toEqual([
      'https://old.example/',
      'https://www.new.example/home',
      'https://www.new.example/welcome',
    ]);
    expect(deps.resolve).toHaveBeenCalledWith('www.new.example');
  });

  it.each([
    ['a private address', 'http://169.254.169.254/latest/meta-data/', 'private'],
    ['a name that points inside', 'https://inside.example/', 'private'],
    ['another scheme', 'file:///etc/passwd', 'scheme'],
    ['an address with credentials', 'https://a:b@elsewhere.example/', 'credentials'],
  ])('refuses a redirect to %s', async (_what, target, reason) => {
    const { deps, requested } = world(
      {
        'https://start.example/': () =>
          new Response(null, { status: 302, headers: { location: target } }),
      },
      { 'inside.example': ['192.168.0.9'] },
    );
    expect(await readPage('start.example', deps)).toEqual({ ok: false, reason });
    expect(requested).toEqual(['https://start.example/']);
  });

  it('gives up after too many redirects, and on a redirect with nowhere to go', async () => {
    const loop = world({
      'https://loop.example/': () =>
        new Response(null, { status: 302, headers: { location: 'https://loop.example/' } }),
    });
    expect(await readPage('loop.example', loop.deps)).toEqual({ ok: false, reason: 'redirects' });
    expect(loop.requested).toHaveLength(LIMITS.redirects + 1);
    const lost = world({ 'https://lost.example/': () => new Response(null, { status: 302 }) });
    expect(await readPage('lost.example', lost.deps)).toEqual({ ok: false, reason: 'failed' });
  });

  it('reads only text: not a download, not an image, not an empty page', async () => {
    const { deps } = world({
      'https://a.example/': () =>
        new Response('%PDF', { headers: { 'content-type': 'application/pdf' } }),
      'https://b.example/': () => new Response('x', { headers: { 'content-type': 'image/png' } }),
      'https://c.example/': () => html('<script>only()</script>'),
      'https://d.example/': () => html('', { status: 404 }),
      'https://e.example/': () =>
        new Response('Plain words', { headers: { 'content-type': 'text/plain' } }),
    });
    expect(await readPage('a.example', deps)).toEqual({ ok: false, reason: 'not-text' });
    expect(await readPage('b.example', deps)).toEqual({ ok: false, reason: 'not-text' });
    expect(await readPage('c.example', deps)).toEqual({ ok: false, reason: 'not-text' });
    expect(await readPage('d.example', deps)).toEqual({ ok: false, reason: 'status' });
    expect(await readPage('e.example', deps)).toEqual({ ok: true, text: 'Plain words' });
  });

  it('reads no more than the size limit, and does not wait for the rest', async () => {
    let pulled = 0;
    const endless = new ReadableStream<Uint8Array>({
      pull(controller) {
        pulled += 1;
        controller.enqueue(new TextEncoder().encode('word '.repeat(100)));
      },
    });
    const { deps } = world({
      'https://big.example/': () =>
        new Response(endless, { headers: { 'content-type': 'text/plain' } }),
    });
    const page = await readPage('big.example', deps, { ...LIMITS, maxBytes: 1_000 });
    expect(page.ok).toBe(true);
    expect(pulled).toBeLessThan(10);
  });

  it('stops when the time limit passes', async () => {
    const { deps } = world({});
    vi.mocked(deps.fetch).mockImplementation(
      (_url, { signal }) =>
        new Promise<Response>((_resolve, reject) => {
          signal.addEventListener('abort', () => reject(signal.reason));
        }),
    );
    expect(await readPage('slow.example', deps, { ...LIMITS, timeoutMs: 20 })).toEqual({
      ok: false,
      reason: 'failed',
    });
  });
});
