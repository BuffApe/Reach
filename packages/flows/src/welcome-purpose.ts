import type { PurposeDef } from '@buffcore/server';
import { z } from 'zod';

const email = z.object({ subject: z.string(), body: z.string() });
const series = z.object({ emails: z.array(email).length(3) });
export type WelcomeDraft = z.infer<typeof series>;

interface Input {
  business: string;
  line: string;
  tone: string;
  knowledge: string[];
  language: string;
}

export const writeWelcomeSeries: PurposeDef = {
  key: 'flows.write_welcome_series',
  class: 'flows',
  kind: 'call',
  description:
    'Write three short welcome emails for new sign-ups in the voice and language of the business.',
  instructions: {
    v1: [
      'Write three emails in order: welcome and one first action; a helpful tip on day two; a week-one check-in inviting a reply.',
      'Use only facts supplied about the business. When a fact is missing, keep the line general.',
      'Keep subjects under 70 characters. Use short paragraphs and the language and voice provided.',
      'Return only the subjects and bodies. Do not include greetings, braces, quotation marks in subjects, signatures, links or footers.',
    ].join('\n'),
  },
  prompt: (given) => {
    const input = given as Input;
    return JSON.stringify(input);
  },
  output: series,
  check: (output) =>
    (output as WelcomeDraft).emails.some(
      ({ subject, body }) =>
        !subject.trim() ||
        subject.length > 70 ||
        !body.trim() ||
        body.length > 4000 ||
        /[{}"“”\r\n]/.test(subject) ||
        /[{}]/.test(body),
    )
      ? 'The welcome series has a missing or invalid subject or body.'
      : undefined,
  fallback: () => ({ emails: [] }),
};
