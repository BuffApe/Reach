import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** What Hermes lacks; Node has them all, so the test takes them away first. */
const LACKING = ['ListFormat', 'RelativeTimeFormat', 'DisplayNames', 'PluralRules'] as const;

describe('the phone Intl polyfills', () => {
  const saved = new Map<string, PropertyDescriptor | undefined>();

  beforeEach(() => {
    for (const name of LACKING) {
      saved.set(name, Object.getOwnPropertyDescriptor(Intl, name));
      Reflect.deleteProperty(Intl, name);
    }
    vi.resetModules();
  });

  afterEach(() => {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(Intl, name, descriptor);
    }
  });

  it('adds what the engine lacks, with English and Spanish words', async () => {
    expect('ListFormat' in Intl).toBe(false);
    await import('./intl.native.ts');
    expect(new Intl.ListFormat('es').format(['Maya', 'Sam'])).toBe('Maya y Sam');
    expect(new Intl.ListFormat('en').format(['Maya', 'Sam', 'Leo'])).toBe('Maya, Sam, and Leo');
    expect(new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(-1, 'day')).toBe(
      'yesterday',
    );
    expect(new Intl.RelativeTimeFormat('es', { numeric: 'auto' }).format(-1, 'day')).toBe('ayer');
    expect(new Intl.PluralRules('es').select(1)).toBe('one');
    expect(new Intl.DisplayNames('es', { type: 'language' }).of('en')).toBe('inglés');
  });

  it('adds nothing on the web', async () => {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(Intl, name, descriptor);
    }
    const before = Intl.ListFormat;
    await import('./intl.ts');
    expect(Intl.ListFormat).toBe(before);
  });
});
