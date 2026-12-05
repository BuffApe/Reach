import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import type { Ctx } from '@buffcore/server';
import { want } from './flow-step.ts';
import { fill, knownFrom } from './template-page.ts';
import type { WriteInput, WrittenUpdate } from './update-purpose.ts';
import { SUBJECT_MAX } from './update-vocabulary.ts';

/** What `reach.get_site` says of the business: the profile's words, which are all the draft is given about it. */
interface Site {
  profile: { businessName: string; line: string; tone: string } | null;
}

/** The shortest subject she would not mind: her own words cut at a word, so a long sentence is not a long subject. */
const SUBJECT_PLAIN = 70;

/** Contact details out of a profile's words, so they never reach the AI (it refuses an input that has one). */
const scrub = (text: string) =>
  text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '')
    .trim();

/** The subject for a plain draft: what she typed, without its last full stop, cut at a word if it is long. */
function plainSubject(intent: string): string {
  const text = intent.trim().replace(/[.!]+$/, '');
  if (text.length <= SUBJECT_PLAIN) return text;
  const cut = text.slice(0, SUBJECT_PLAIN);
  return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), 1))}…`.slice(0, SUBJECT_MAX);
}

/** The draft Reach writes itself from her own words when the AI has none: a greeting, her words, a line to reply. */
export function plainDraft(ctx: Ctx, intent: string, note: string): WrittenUpdate {
  return {
    subject: plainSubject(intent),
    body: ctx.t('flows.update.plain.body', { text: note.trim() || intent.trim() }),
  };
}

/**
 * The words of an update (the "write newsletters" purpose): from what she typed, the release note she pasted,
 * what Reach understood of her business (asked of `reach` by key) and, when she has one, the shape of her
 * newsletter or updates template (with its variables filled in a neutral way, so none is left in the draft).
 * Without the AI, with an answer that fails its check, or with words the AI refuses to take (an email address
 * or a phone number in what she typed), the draft is a plain one from her own words. Answers which it was.
 */
export async function draftWords(
  ctx: Ctx,
  given: { intent: string; note: string; template: { subject: string; body: string } | null },
): Promise<WrittenUpdate & { by: 'ai' | 'plain' }> {
  const site = await want<Site>(ctx, 'reach.get_site', {});
  const profile = 'done' in site ? site.done.profile : null;
  const business = profile?.businessName ?? '';
  const neutral = (text: string) => fill(text, knownFrom({ product: business }), {}, 'there');
  const input: WriteInput = {
    intent: given.intent,
    note: given.note,
    businessName: scrub(business),
    line: scrub(profile?.line ?? ''),
    tone: scrub(profile?.tone ?? ''),
    language: ctx.locale,
    pattern: given.template
      ? { subject: neutral(given.template.subject), body: neutral(given.template.body) }
      : null,
  };
  try {
    const { output, fallbackUsed } = await run<WrittenUpdate>(ctx, {
      purpose: 'flows.write_newsletter',
      input,
    });
    // An answer that passed its check has a subject and a body, so only the fallback means "no draft".
    if (!fallbackUsed) {
      return { subject: output.subject.trim(), body: output.body.trim(), by: 'ai' };
    }
  } catch (error) {
    // Refused (an address or a phone number in what she typed) or no answer at all: the plain draft.
    if (!(error instanceof AiInputRejected || error instanceof AiUnavailable)) throw error;
  }
  return { ...plainDraft(ctx, given.intent, given.note), by: 'plain' };
}
