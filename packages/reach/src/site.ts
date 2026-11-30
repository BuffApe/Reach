import { uuidv7 } from '@buffcore/db';
import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import { type Ctx, flushOrConflict } from '@buffcore/server';
import { FirstEmailEntity, SiteProfileEntity, type Source, toSiteProfile } from './entity.ts';
import { spend } from './ledger.ts';
import { NOTHING_UNDERSTOOD, type SiteReading } from './purpose.ts';

/**
 * What one website read draws from the credit: a cent. The text is capped at 20,000 characters and
 * the answer at 600 tokens, so at the pinned model's catalog price the AI's cost with the 20% added
 * (Q2) stays under a cent. BuffCore gives no public way to read a call's cost (its `ai_calls` is
 * the `ai` module's own), so this is the ceiling, not the measure; the real cost is in AI › Calls.
 * When a call's cost comes back with its result, charge that instead (a request to BuffCore).
 */
export const READ_COST_CENTS = 1;

const EMAIL = /[^\s@<>()"']+@[^\s@<>()"']+\.[^\s@<>()"']+/g;
/** A run of digits and phone punctuation; it is a phone number when it holds seven digits or more. */
const DIGITS = /\+?\d[\d\s().-]{5,}\d/g;
const PHONE_DIGITS = 7;

/**
 * The AI gets no email addresses or phone numbers (they are people's, and its input rejects them),
 * so a website's own contact details are taken out before it reads.
 */
export function scrub(text: string): string {
  return text
    .replace(EMAIL, ' ')
    .replace(DIGITS, (run) => (run.replace(/\D/g, '').length >= PHONE_DIGITS ? ' ' : run))
    .replace(/\s+/g, ' ')
    .trim();
}

export const profileOf = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(SiteProfileEntity, { accountId });

/**
 * Throw away the welcome draft not yet sent: it was written from a profile that has just changed,
 * so the next one is written from the new words. One already sent stays as it was.
 */
export const forgetDraft = (ctx: Ctx, accountId: string) =>
  ctx.em.nativeDelete(FirstEmailEntity, { accountId, sentAt: null });

/**
 * Create or replace the workspace's one profile, keeping what reading has cost so far. What a read
 * cost is drawn from the balance first, so a workspace's ledger starts from what it had before; the
 * profile keeps what was actually drawn, which is never more than was there.
 */
export async function saveProfile(
  ctx: Ctx,
  accountId: string,
  values: SiteReading & { source: Source },
  chargeCents: number,
) {
  await forgetDraft(ctx, accountId);
  const drawnCents =
    chargeCents > 0 ? await spend(ctx, accountId, 'site', chargeCents, `site:${uuidv7()}`) : 0;
  const found = await profileOf(ctx, accountId);
  const fields = { ...values, edited: false };
  const row = found
    ? Object.assign(found, fields, { readCostCents: found.readCostCents + drawnCents })
    : ctx.em.create(SiteProfileEntity, {
        accountId,
        ...fields,
        readCostCents: drawnCents,
        knowledgeMovedAt: null,
      });
  await flushOrConflict(ctx.em);
  return toSiteProfile(row);
}

/**
 * Read a business's website text with the AI. Nothing understood (the AI is off, failing, over its
 * cap, or the page isn't about a business): `null`, with nothing charged, so the person is asked
 * three short questions instead.
 */
export async function understand(
  ctx: Ctx,
  text: string,
): Promise<{ reading: SiteReading; costCents: number } | null> {
  try {
    const { output, fallbackUsed } = await run<SiteReading>(ctx, {
      purpose: 'reach.read_website',
      input: { text: scrub(text) },
    });
    if (fallbackUsed || output === NOTHING_UNDERSTOOD || !output.businessName.trim()) return null;
    return { reading: output, costCents: READ_COST_CENTS };
  } catch (error) {
    // The AI refused an input it doesn't take, or has no answer at all: the three questions.
    if (error instanceof AiInputRejected || error instanceof AiUnavailable) return null;
    throw error;
  }
}
