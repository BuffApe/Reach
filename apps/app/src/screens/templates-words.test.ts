import { describe, expect, it } from 'vitest';
import { agoWords, listWords, rowWords } from './templates-words.ts';

const NOW = Date.parse('2026-11-18T12:00:00.000Z');

describe('how Templates talks about time and lists', () => {
  it('says when something last happened in minutes, hours or days, in her language', () => {
    expect(agoWords('en', '2026-11-18T11:54:00.000Z', NOW)).toBe('6 minutes ago');
    // Never "0 minutes ago": what just happened is a minute ago.
    expect(agoWords('en', '2026-11-18T11:59:50.000Z', NOW)).toBe('1 minute ago');
    expect(agoWords('en', '2026-11-18T09:00:00.000Z', NOW)).toBe('3 hours ago');
    expect(agoWords('en', '2026-11-16T12:00:00.000Z', NOW)).toBe('2 days ago');
    expect(agoWords('es', '2026-11-18T11:54:00.000Z', NOW)).toBe('hace 6 minutos');
  });

  it('puts names in a sentence', () => {
    expect(listWords('en', ['Welcome', 'Thank-you'])).toBe('Welcome and Thank-you');
    expect(listWords('en', ['Welcome'])).toBe('Welcome');
  });

  it('says what a row holds: when it last went out and which flows use it', () => {
    const t = ((key: string, values?: Record<string, unknown>) =>
      `${key}:${JSON.stringify(values ?? {})}`) as never;
    const said = rowWords(
      t,
      'en',
      {
        last: { at: '2026-11-17T16:20:00.000Z', count: 2 },
        usedBy: [{ name: 'A' }, { name: 'B' }],
      },
      NOW,
    );
    expect(said).toContain('app.tpl.row');
    expect(said).toContain('A and B');
    // This year's day has no year (SEND-14); another year's keeps it.
    expect(said).toContain('Nov 17');
    expect(said).not.toContain('2026');
    const old = rowWords(
      t,
      'en',
      { last: { at: '2025-11-17T16:20:00.000Z', count: 2 }, usedBy: [] },
      NOW,
    );
    expect(old).toContain('Nov 17, 2025');
    const none = rowWords(t, 'en', { last: null, usedBy: [] }, NOW);
    expect(none).toContain('app.tpl.never');
    expect(none).toContain('app.tpl.row.unused');
    expect(none).not.toContain('app.tpl.started');
  });

  it('says first that her product starts a receipt, a code or a reset', () => {
    const t = ((key: string, values?: Record<string, unknown>) =>
      `${key}:${JSON.stringify(values ?? {})}`) as never;
    const said = rowWords(t, 'en', { purpose: 'transactional', last: null, usedBy: [] }, NOW);
    expect(said.startsWith('app.tpl.started')).toBe(true);
  });
});
