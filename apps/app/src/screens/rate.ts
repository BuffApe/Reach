import { MARKUP_PERCENT } from 'reach-extension/markup';

/** A cost with four decimals, so $0.0040 and $0.0002 line up: millionths of a dollar, through `Intl`. */
export const fourOf = (locale: string, micros: number): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 4,
    maximumFractionDigits: 4,
  }).format(micros / 1_000_000);

/** About what one email costs, whatever sends it: the brief's $0.10 per 1,000, plus the markup (20%). */
export const emailCost = (locale: string, count: number): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format((0.1 / 1000) * (1 + MARKUP_PERCENT / 100) * Math.max(1, count));

/**
 * About what one text costs: the sample figure of the brief (the carrier's price and its fees, plus the markup),
 * shown only on the playbooks that come after the first release, which send texts.
 */
export const textRate = (locale: string): string =>
  new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  }).format(0.0084);

/** The same for one email. */
export const emailRate = (locale: string): string => emailCost(locale, 1);

/** What one email costs in cents, fraction kept: the brief's $0.10 per 1,000, plus the markup. */
const EMAIL_CENTS = 0.01 * (1 + MARKUP_PERCENT / 100);

export const emailCeiling = (count: number) => Math.ceil(EMAIL_CENTS * count);

/**
 * About how many more emails `cents` pays for (HOME-08), to two figures, so it reads as the estimate
 * it is ("about 3,300", never "3,333").
 */
export const emailsLeft = (cents: number, each: number = EMAIL_CENTS): number =>
  cents <= 0 ? 0 : Number((cents / each).toPrecision(2));
