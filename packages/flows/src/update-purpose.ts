import type { PurposeDef } from '@buffcore/server';
import { z } from 'zod';
import { BODY_MAX, SUBJECT_MAX } from './update-vocabulary.ts';

/** What the AI wrote: a subject and a body, without the signature, the address or the footer (the frame adds those). */
export const writtenUpdate = z.object({ subject: z.string(), body: z.string() });
export type WrittenUpdate = z.infer<typeof writtenUpdate>;

/** What the draft is given: her own words, what Reach understood of her business, and the form to keep to. */
export interface WriteInput {
  /** What she typed: "Tell my beta users the CSV export is live." */
  intent: string;
  /** The release note she pasted, or none. */
  note: string;
  businessName: string;
  line: string;
  tone: string;
  language: string;
  /** The words of her newsletter or updates template, to keep to its shape, or none. */
  pattern: { subject: string; body: string } | null;
}

/** What the draft answers when AI can't: nothing, so the route writes a plain draft from her own words. */
export const NO_UPDATE: WrittenUpdate = { subject: '', body: '' };

/**
 * "Write newsletters": what she wants to tell people, the release note she pasted and what Reach understood
 * of her business in; the update's subject and body out, in her product's voice. It writes only from what it
 * is given: no invented facts, prices, links or promises, and never a signature, an address or an unsubscribe
 * line (the frame adds those). The input is her own words and the profile's, never a person's data: an
 * address or a phone number in it is refused, and the fallback is a plain draft from her own words.
 */
export const writeNewsletter: PurposeDef = {
  key: 'flows.write_newsletter',
  class: 'flows',
  kind: 'call',
  description:
    "Write an update to a business's own people (a newsletter or a product update) from what the owner wants to say, a release note they pasted and what the business does, in its own voice.",
  instructions: {
    v1: [
      "You write an email update from a small business to its own people (its beta users, subscribers or customers) in the business's own voice.",
      'Use only what you are given: what the owner wants to tell people, the release note, and what the business does and how it sounds. Never invent facts, features, dates, prices, links or promises.',
      'Write in the language named in `language`, and in the tone given. Plain words, short sentences, one thing said well.',
      'subject: a short, plain subject line under 70 characters that says what the update is.',
      'body: story first (why it matters to the reader), then what is new, then one ask or a line inviting them to reply. Three short paragraphs at most. Start with a greeting such as "Hi there,".',
      'If a form (a template) is given, keep to its shape and voice, but write about what the owner wants to tell people.',
      "Do not sign with a person's name. Do not add a footer, an address, a signature, an unsubscribe line or any {braces}.",
    ].join('\n'),
  },
  prompt: (input) => {
    const { intent, note, businessName, line, tone, language, pattern } = input as WriteInput;
    return [
      `Business: ${businessName}`,
      `What it does: ${line}`,
      `Tone: ${tone}`,
      `Language: ${language}`,
      `What the owner wants to tell people: ${intent}`,
      note.trim() ? `Release note:\n${note}` : 'Release note: none',
      pattern ? `Form to keep to:\nSubject: ${pattern.subject}\n${pattern.body}` : 'Form: none',
    ].join('\n');
  },
  output: writtenUpdate,
  check: (output) => {
    const { subject, body } = output as WrittenUpdate;
    if (!subject.trim() || !body.trim()) return 'The draft is empty.';
    if (subject.length > SUBJECT_MAX) return 'The subject is too long.';
    if (body.length > BODY_MAX) return 'The body is too long.';
    if (/\{[^}]*\}/.test(subject + body)) return 'The draft has a {variable} in it.';
    return undefined;
  },
  fallback: () => NO_UPDATE,
};
