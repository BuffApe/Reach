import type { PurposeDef } from '@buffcore/server';
import { z } from 'zod';

/** What the AI understands from a website's text (C-002). */
export const siteReading = z.object({
  businessName: z.string(),
  line: z.string(),
  tone: z.string(),
  questions: z.array(z.string()).max(5),
});
export type SiteReading = z.infer<typeof siteReading>;

const MAX_LINE = 300;

/** What the read answers when AI can't: nothing understood, so the person is asked three questions. */
export const NOTHING_UNDERSTOOD: SiteReading = {
  businessName: '',
  line: '',
  tone: '',
  questions: [],
};

/**
 * "Read the website": the text of a business's own page in, its name, one line, tone and the
 * questions customers ask out. The three short questions are its fallback (the route answers
 * `unreadable` and charges nothing).
 */
export const readWebsite: PurposeDef = {
  key: 'reach.read_website',
  class: 'reach',
  kind: 'call',
  description:
    'Understand a business from the text of its own website: name, one line, tone, questions.',
  instructions: {
    v1: [
      "You read the text of a small business's own website and say what you understood.",
      'Answer in the language of the text. Never invent: use only what the text says.',
      'businessName: the name of the product or business, as the site writes it.',
      'line: one plain sentence on what it is and who it helps, under 200 characters.',
      'tone: two or three words for how the site sounds, such as "Friendly and plain".',
      "questions: up to three short questions a new customer would ask, in the customer's words.",
      'If the text is not about a business or product, answer with an empty businessName.',
    ].join('\n'),
  },
  prompt: (input) => `Website text:\n\n${(input as { text: string }).text}`,
  output: siteReading,
  check: (output) => {
    const { businessName, line } = output as SiteReading;
    if (!businessName.trim() || !line.trim()) return 'The read understood no business.';
    if (line.length > MAX_LINE) return 'The one line is too long.';
    return undefined;
  },
  fallback: () => NOTHING_UNDERSTOOD,
};

/** The welcome email the AI wrote (C-004): a subject and a short body, without the footer. */
export const welcomeEmail = z.object({ subject: z.string(), body: z.string() });
export type WelcomeEmail = z.infer<typeof welcomeEmail>;

const MAX_SUBJECT = 120;
const MAX_BODY = 1_500;

/** What the draft answers when AI can't: nothing, so the route writes the plain welcome itself. */
export const NO_DRAFT: WelcomeEmail = { subject: '', body: '' };

/**
 * "Write the welcome email": what Reach understood about a business in, the first email it sends
 * to its own owner out, in the business's tone. The input is the profile's words only (the route
 * takes out any contact details first); the footer is never written here, the channel adds it.
 */
export const welcomeDraft: PurposeDef = {
  key: 'reach.welcome_draft',
  class: 'reach',
  kind: 'call',
  description:
    "Write the welcome email a business would send a new customer, in the business's own tone.",
  instructions: {
    v1: [
      'You write the first welcome email a small business sends to a new customer.',
      "Use only what you are given: the business's name, what it does and how it sounds. Never invent facts, prices, links or promises.",
      'Write in the language named in `language`, and in the tone given.',
      'subject: a short, plain subject line under 70 characters.',
      'body: three or four short sentences. Greet the reader, say what the business does, and invite them to reply to the email with any question.',
      "Do not sign with a person's name, and do not add a footer, an unsubscribe line or any address.",
    ].join('\n'),
  },
  prompt: (input) => {
    const { businessName, line, tone, language } = input as WelcomeInput;
    return [
      `Business: ${businessName}`,
      `What it does: ${line}`,
      `Tone: ${tone}`,
      `Language: ${language}`,
    ].join('\n');
  },
  output: welcomeEmail,
  check: (output) => {
    const { subject, body } = output as WelcomeEmail;
    if (!subject.trim() || !body.trim()) return 'The draft is empty.';
    if (subject.length > MAX_SUBJECT) return 'The subject is too long.';
    if (body.length > MAX_BODY) return 'The body is too long.';
    return undefined;
  },
  fallback: () => NO_DRAFT,
};

/** What the draft is given: the profile's words (scrubbed of contact details) and a language. */
export interface WelcomeInput {
  businessName: string;
  line: string;
  tone: string;
  language: string;
}
