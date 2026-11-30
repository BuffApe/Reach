import { createI18n } from '@buffcore/i18n';
import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import type { Ctx } from '@buffcore/server';
import { beforeEach, expect, it, vi } from 'vitest';
import { want } from './flow-step.ts';
import en from './locales/welcome-en.ts';
import es from './locales/welcome-es.json' with { type: 'json' };
import { welcomeDraft } from './welcome-draft.ts';
import { writeWelcomeSeries } from './welcome-purpose.ts';

vi.mock('@buffcore/modules/ai', async (original) => ({
  ...(await original<typeof import('@buffcore/modules/ai')>()),
  run: vi.fn(),
}));
vi.mock('./flow-step.ts', () => ({ want: vi.fn() }));

const context = (locale: 'en' | 'es') =>
  ({ locale, t: createI18n({ catalogs: [{ en, es }], locale }).forLocale(locale) }) as Ctx;

const emails = [
  { subject: ' Bienvenida ', body: ' Empieza aquí. ' },
  { subject: 'Prueba esto', body: 'Un consejo útil.' },
  { subject: 'Primera semana', body: '¿Cómo te va?' },
];

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(want).mockResolvedValue({ missing: 'package' });
});

it('drafts all three mails in Spanish using the site and workspace knowledge with contact details removed', async () => {
  vi.mocked(want)
    .mockResolvedValueOnce({
      done: {
        profile: { line: 'Plan notes. team@example.com', tone: 'Kind +1 415 555 0123' },
      } as never,
    })
    .mockResolvedValueOnce({
      done: {
        items: [
          { type: 'answer', text: 'Start with a list.' },
          { type: 'memory', text: 'Someone liked it.' },
        ],
      } as never,
    });
  vi.mocked(run).mockResolvedValue({ output: { emails }, fallbackUsed: false } as never);
  const ctx = context('es');
  const drafted = await welcomeDraft(ctx, ' Lumen help@example.com ');
  expect(vi.mocked(run)).toHaveBeenCalledWith(ctx, {
    purpose: 'flows.write_welcome_series',
    input: {
      business: 'Lumen',
      line: 'Plan notes.',
      tone: 'Kind',
      knowledge: ['Start with a list.'],
      language: 'es',
    },
  });
  expect([...(drafted ?? [])]).toMatchObject([
    ['mail-1', { title: 'Enviar “Bienvenida”', body: 'Hola {first name},\n\nEmpieza aquí.' }],
    ['mail-2', { title: 'Enviar “Prueba esto”' }],
    ['mail-3', { title: 'Enviar “Primera semana”' }],
  ]);
});

it('uses the catalog draft when the AI reports a fallback', async () => {
  vi.mocked(want).mockResolvedValueOnce({ done: { profile: null } as never });
  vi.mocked(run).mockResolvedValue({ output: { emails: [] }, fallbackUsed: true } as never);
  const ctx = context('en');
  await expect(welcomeDraft(ctx, 'Lumen')).resolves.toBeUndefined();
  expect(vi.mocked(run)).toHaveBeenCalledWith(
    ctx,
    expect.objectContaining({
      input: { business: 'Lumen', line: '', tone: '', knowledge: [], language: 'en' },
    }),
  );
});

it.each([AiInputRejected, AiUnavailable])('uses the catalog draft for %s', async (Failure) => {
  vi.mocked(run).mockRejectedValue(new Failure('fixture'));
  await expect(welcomeDraft(context('en'), 'Lumen')).resolves.toBeUndefined();
});

it('surfaces unexpected failures', async () => {
  vi.mocked(run).mockRejectedValue(new Error('unexpected'));
  await expect(welcomeDraft(context('en'), 'Lumen')).rejects.toThrow('unexpected');
});

it('serializes the prompt input and validates exactly three short, plain emails', () => {
  const input = { business: 'Lumen', line: '', tone: '', knowledge: [], language: 'es' };
  expect(writeWelcomeSeries.prompt?.(input, { locale: 'es' })).toBe(JSON.stringify(input));
  expect(writeWelcomeSeries.output?.safeParse({ emails }).success).toBe(true);
  expect(writeWelcomeSeries.output?.safeParse({ emails: emails.slice(0, 2) }).success).toBe(false);
  expect(writeWelcomeSeries.check?.({ emails })).toBeUndefined();
  for (const invalid of [
    { subject: ' ', body: 'Good' },
    { subject: 'a'.repeat(71), body: 'Good' },
    { subject: 'Good', body: ' ' },
    { subject: 'Good', body: 'a'.repeat(4001) },
    { subject: '“Quoted”', body: 'Good' },
    { subject: 'Good', body: 'Hello {guest}' },
  ]) {
    expect(writeWelcomeSeries.check?.({ emails: [invalid, ...emails.slice(1)] })).toBeTruthy();
  }
  expect(writeWelcomeSeries.fallback?.(input)).toEqual({ emails: [] });
});
