/**
 * What emails cost, in her words (C-012, C-068, C-069), from the one price: every email adds about
 * $0.0001 to one running total for her account, and a cent leaves the balance each time it reaches
 * one. Before a send she sees the most it can take; after, the fraction it added.
 */
import { fine } from './data/facts.ts';
import { costCents, exactCents } from './data/update.ts';
import type { Common } from './screen-common.ts';

/** "about $0.0015, in your running total". */
export const spentText = (n: number, c: Common): string =>
  c.t('app.cost.running', { amount: fine(exactCents(n), c.locale) });

/** "at most $0.01": what `n` more emails can take, never less than what they will. */
export const costText = (n: number, c: Common): string =>
  c.t('app.cost.atMost', { amount: c.money(costCents(n)) });

/** "At most $0.01", on a row of its own. */
export const costRow = (n: number, c: Common): string =>
  c.t('app.cost.atMostRow', { amount: c.money(costCents(n)) });
