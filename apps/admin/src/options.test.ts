import { createAdmin } from '@buffcore/admin-shell';
import { describe, expect, it } from 'vitest';
import { consoleOptions } from './options.ts';

// C-093: the console was a blank page because a section and an extension shared a key, and nothing
// built the console's real options. These build them as main.tsx does and run the shell's own
// checks. C-127: the console is Reach's staff's, so it has no Home and no Lines of its own.
const settings = {
  apiUrl: 'http://api.test',
  appUrl: 'http://app.test',
  environment: 'development',
} as const;

describe("the console's options", () => {
  it("pass the shell's own checks, so the console opens", () => {
    expect(() => createAdmin(consoleOptions(settings))).not.toThrow();
  });

  it("open on BuffCore's Overview: no home is chosen", () => {
    expect(consoleOptions(settings).home).toBeUndefined();
  });

  it('have no section of Maya’s: no Home at /reach and no Lines at /lines', () => {
    const { sections = [] } = consoleOptions(settings);
    const paths = sections.flatMap((s) => s.items.map((item) => item.path));
    expect(paths).not.toContain('/reach');
    expect(paths).not.toContain('/lines');
  });

  it('name the product “Reach” on sign-in, never its key (CONSOLE-21)', () => {
    const { product } = consoleOptions(settings);
    expect(product.displayName).toBe('Reach');
    expect(product.name).toBe('reach');
  });

  it('keep the extensions, with their own sections', () => {
    const { extensions = [] } = consoleOptions(settings);
    expect(extensions.map((e) => e.key)).toContain('reach');
  });

  it("fail on the names it had before: a home the 'reach' extension shares", () => {
    const before = {
      ...consoleOptions(settings),
      home: 'reach',
      sections: [{ key: 'reach', items: [] }],
    };
    expect(() => createAdmin(before)).toThrow(/names both a product section/);
  });
});
