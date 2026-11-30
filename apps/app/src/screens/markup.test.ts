import { MARKUP_PERCENT } from 'reach-extension/markup';
import { describe, expect, it } from 'vitest';
import { markupPercent } from '../../../../prototype/data/balance.ts';
import { costCents, MILLI_PER_EMAIL } from '../../../../prototype/data/update.ts';
import { emailRate } from './rate.ts';

/** C-122 (Q19): the markup is 20%, and the prototype's prices are the product's. */
describe('the markup', () => {
  it('is the product value in the prototype: the same percent, the same price of an email', () => {
    expect(markupPercent).toBe(MARKUP_PERCENT);
    expect(MARKUP_PERCENT).toBe(20);
    // $0.10 per 1,000 and 20%: 0.012 of a cent, held as 12 thousandths of a cent.
    expect(MILLI_PER_EMAIL).toBe(12);
    expect(costCents(1000)).toBe(12);
  });

  it('is what the balance says an email costs', () => {
    expect(emailRate('en-US')).toBe('$0.0001');
  });
});
