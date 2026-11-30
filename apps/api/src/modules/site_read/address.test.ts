import { describe, expect, it } from 'vitest';
import { isPublicAddress } from './address.ts';
import { pageText } from './page-text.ts';

describe('which addresses may be read', () => {
  it.each([
    '93.184.216.34',
    '8.8.8.8',
    '172.32.0.1',
    '2606:4700:4700::1111',
    '::ffff:8.8.8.8',
    '[2606:4700:4700::1111]',
  ])('allows the public address %s', (address) => {
    expect(isPublicAddress(address)).toBe(true);
  });

  it.each([
    '127.0.0.1',
    '127.255.255.254',
    '10.0.0.5',
    '172.16.0.1',
    '172.31.255.255',
    '192.168.1.1',
    '169.254.169.254',
    '100.64.0.1',
    '0.0.0.0',
    '224.0.0.1',
    '255.255.255.255',
    '192.0.2.10',
    '::',
    '::1',
    'fe80::1',
    'fd00::1',
    'ff02::1',
    '64:ff9b::7f00:1',
    '2001:db8::1',
    '::ffff:127.0.0.1',
    '::ffff:7f00:1',
    '::ffff:a9fe:a9fe',
    '[::1]',
  ])('refuses the private, loopback or link-local address %s', (address) => {
    expect(isPublicAddress(address)).toBe(false);
  });

  it('refuses a name and anything that is not an address', () => {
    expect(isPublicAddress('localhost')).toBe(false);
    expect(isPublicAddress('')).toBe(false);
    expect(isPublicAddress('999.1.1.1')).toBe(false);
  });
});

describe('the words on a page', () => {
  it('keeps the title, the description and what a reader sees, and drops scripts and styles', () => {
    const html = `<!doctype html><html><head><title>Lumen &amp; Co</title>
      <meta name="description" content="Notes that sort themselves">
      <style>p { color: red }</style><script>alert('x')</script></head>
      <body><header>Menu</header><h1>Find &#38; ask</h1><p>Works&nbsp;offline.</p>
      <!-- hidden --><noscript>Turn on scripts</noscript></body></html>`;
    const text = pageText(html, 'text/html; charset=utf-8');
    expect(text).toContain('Lumen & Co');
    expect(text).toContain('Notes that sort themselves');
    expect(text).toContain('Menu');
    expect(text).toContain('Find & ask');
    expect(text).toContain('Works offline.');
    expect(text).not.toMatch(/alert|color: red|hidden|Turn on scripts|<|>/);
  });

  it('reads the og:description when a page has no description, and ignores bad entities', () => {
    const html = `<meta property='og:description' content='Plain words'><p>&#0; &#x1F600; &bogus;</p>`;
    expect(pageText(html, 'text/html')).toContain('Plain words');
    expect(pageText(html, 'text/html')).toContain('😀');
    expect(pageText(html, 'text/html')).toContain('&bogus;');
  });

  it('passes plain text through, squeezed and capped', () => {
    expect(pageText('  Hello \n\n  world ', 'text/plain')).toBe('Hello world');
    expect(pageText('a'.repeat(30_000), 'text/plain')).toHaveLength(20_000);
  });
});
