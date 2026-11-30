import { describe, expect, it } from 'vitest';
import { wordsOf } from './search.ts';
import { sensitiveReason } from './sensitive.ts';

describe('the words of a question', () => {
  it('keeps letters and digits, drops common words in English and Spanish, and each word once', () => {
    expect(wordsOf('Can I get a refund on my annual plan? Refund!')).toEqual([
      'get',
      'refund',
      'annual',
      'plan',
    ]);
    expect(wordsOf('¿Cuándo llega el pedido a Canadá?')).toEqual([
      'cuándo',
      'llega',
      'pedido',
      'canadá',
    ]);
    expect(wordsOf('Order 4521')).toEqual(['order', '4521']);
  });

  it('gives nothing for a question of common words or none', () => {
    expect(wordsOf('What is the?')).toEqual([]);
    expect(wordsOf('')).toEqual([]);
  });

  it('looks for at most 24 words', () => {
    const many = Array.from({ length: 40 }, (_, n) => `word${n}`).join(' ');
    expect(wordsOf(many)).toHaveLength(24);
  });
});

describe('what no memory may hold', () => {
  it('names a card number, whatever its spacing, and lets other long numbers through', () => {
    expect(sensitiveReason('4242424242424242')).toBe('card');
    expect(sensitiveReason('card 4242-4242-4242-4242 expires soon')).toBe('card');
    expect(sensitiveReason('Order 1234 5678 9012 3456')).toBeNull();
    expect(sensitiveReason('Call 555 0100')).toBeNull();
  });

  it('names an ID number, a password or key, and a health detail, in English or Spanish', () => {
    expect(sensitiveReason('SSN 123-45-6789')).toBe('id_number');
    expect(sensitiveReason('the passcode: 8841')).toBe('secret');
    // Built at runtime, so no key-shaped literal sits in the source for the secrets check to refuse.
    const liveKey = ['sk', 'live', 'abcdefgh12345678'].join('_');
    expect(sensitiveReason(`key ${liveKey}`)).toBe('secret');
    expect(sensitiveReason('api key = abcdef123456')).toBe('secret');
    expect(sensitiveReason('Tiene un diagnóstico reciente')).toBe('health');
    expect(sensitiveReason('She is pregnant')).toBe('health');
  });

  it('lets an ordinary preference through', () => {
    expect(sensitiveReason('Prefers short replies and writes in Spanish.')).toBeNull();
    expect(sensitiveReason('Her pin on the map is the shop, not the warehouse')).toBeNull();
  });
});
