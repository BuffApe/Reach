// @vitest-environment node
// A reply's subject (C-139): "Re: " once before the conversation's, never "Re: Re:".
import { AppError, type Ctx, useAction } from '@buffcore/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { replySubject, reSubject } from './reply-subject.ts';

vi.mock('@buffcore/server', async (original) => {
  const actual = await original<typeof import('@buffcore/server')>();
  return { ...actual, useAction: vi.fn() };
});

const ask = vi.mocked(useAction);

/** A conversation's emails, newest first, as the store would give them. */
const ctxWith = (items: { subject: string | null; reference: string | null }[]) =>
  ({ em: { find: vi.fn(async () => items) } }) as unknown as Ctx;

describe('a reply’s subject', () => {
  it('puts one Re: before the subject, whatever the conversation already put there', () => {
    expect(reSubject('Team plan for 8 people?')).toBe('Re: Team plan for 8 people?');
    expect(reSubject('Re: Team plan')).toBe('Re: Team plan');
    expect(reSubject('RE: re:Re :  Team plan')).toBe('Re: Team plan');
    // Other mailboxes' own words for it: German, Scandinavian and Dutch.
    expect(reSubject('AW: Rechnung')).toBe('Re: Rechnung');
    expect(reSubject('SV: Faktura')).toBe('Re: Faktura');
    expect(reSubject('Antw: Factuur')).toBe('Re: Factuur');
  });

  it('keeps a word that only starts like one, and gives nothing for a subject of none', () => {
    expect(reSubject('Recipe ideas')).toBe('Re: Recipe ideas');
    expect(reSubject('Re: ')).toBe('');
    expect(reSubject('   ')).toBe('');
  });
});

describe('the subject a reply answers', () => {
  beforeEach(() => ask.mockReset());

  it('takes a member’s own subject first, without asking channels', async () => {
    const ctx = ctxWith([{ subject: 'Your invoice', reference: 'm1' }]);
    expect(await replySubject(ctx, 'a', 't')).toBe('Re: Your invoice');
    expect(ask).not.toHaveBeenCalled();
  });

  it('asks channels for the newest email’s subject, passing over those it cannot say', async () => {
    const ctx = ctxWith([
      { subject: null, reference: null },
      { subject: null, reference: 'gone' },
      { subject: null, reference: 'odd' },
      { subject: null, reference: 'missing' },
      { subject: null, reference: 'm1' },
    ]);
    // In the order they are asked: gone, an answer it cannot read, no channels, then the one.
    ask
      .mockRejectedValueOnce(new AppError('not_found'))
      .mockResolvedValueOnce({ done: { message: {} } })
      .mockResolvedValueOnce({ missing: 'channels.get_message' } as never)
      .mockResolvedValueOnce({ done: { message: { subject: 'Team plan for 8 people?' } } });
    expect(await replySubject(ctx, 'a', 't')).toBe('Re: Team plan for 8 people?');
    expect(ask).toHaveBeenLastCalledWith(ctx, 'channels.get_message', { params: { id: 'm1' } });
  });

  it('is empty when no email had one, and lets an outage through', async () => {
    expect(await replySubject(ctxWith([{ subject: '', reference: null }]), 'a', 't')).toBe('');
    ask.mockRejectedValueOnce(new TypeError('down'));
    await expect(
      replySubject(ctxWith([{ subject: null, reference: 'm1' }]), 'a', 't'),
    ).rejects.toBeInstanceOf(TypeError);
  });
});
