import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

const require = createRequire(import.meta.url);
const plugin = require('../plugins/local-cleartext.cjs');

describe('the Android local cleartext plugin', () => {
  let dir: string | undefined;
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true });
    dir = undefined;
  });

  it('allows plain HTTP to the phone loopback only, with no base config', () => {
    const xml: string = plugin.NETWORK_SECURITY_XML;
    const domains = [...xml.matchAll(/<domain [^>]*>([^<]+)<\/domain>/g)].map((m) => m[1]);
    expect(domains).toEqual(['localhost', '127.0.0.1']);
    expect(xml).not.toContain('base-config');
    expect(xml).not.toContain('includeSubdomains="true"');
    expect(xml.match(/cleartextTrafficPermitted="true"/g)).toHaveLength(1);
  });

  it('points the main application at the file', () => {
    const manifest = { manifest: { application: [{ $: { 'android:name': '.MainApplication' } }] } };
    plugin.setNetworkSecurityConfig(manifest);
    expect(manifest.manifest.application[0]?.$).toMatchObject({
      'android:networkSecurityConfig': '@xml/network_security_config',
    });
  });

  it('writes the file under res/xml of the Android project', () => {
    dir = mkdtempSync(join(tmpdir(), 'reach-android-'));
    plugin.writeNetworkSecurityXml(dir);
    const written = readFileSync(
      join(dir, 'app', 'src', 'main', 'res', 'xml', 'network_security_config.xml'),
      'utf8',
    );
    expect(written).toBe(plugin.NETWORK_SECURITY_XML);
  });

  it('is one of the app config plugins', () => {
    const app = JSON.parse(readFileSync(join(import.meta.dirname, '..', 'app.json'), 'utf8'));
    expect(app.expo.plugins).toContain('./plugins/local-cleartext.cjs');
  });
});
