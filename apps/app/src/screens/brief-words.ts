import type { T } from '@buffcore/i18n';

export function briefCounts(
  fmt: (n: number) => string,
  need: number,
  risk: number,
  handled: number,
) {
  return { need: fmt(need + risk), risk: fmt(risk), handled: fmt(handled) };
}

/** Say only the parts with activity, and use the whole cents reported by the record. */
export function briefAiWords(
  counts: { sorted: number; drafts: number; sent: number; handled: number; drawn: number },
  t: T,
  money: (cents: number) => string,
  off?: string,
) {
  const parts = (['sorted', 'drafts', 'sent'] as const)
    .filter((key) => counts[key] > 0)
    .map((key) => t(`app.home.brief.ai.${key}`, { count: counts[key] }));
  if (parts.length === 0) return { line: t('app.home.brief.ai.nothing'), off };
  return {
    line: t('app.home.brief.ai.line', { handled: counts.handled, parts: parts.join('\u00a0· ') }),
    cost: t('app.home.brief.ai.cost', { amount: money(counts.drawn) }),
    off,
  };
}
