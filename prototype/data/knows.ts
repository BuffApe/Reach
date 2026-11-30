/**
 * What Reach knows about the business (C-030): sample items made from what the website read gave
 * (C-002), a document and a fact she can add, and what the last draft used. Made up, never real.
 */
import { site } from './maya.ts';

/** What an item is, in the catalog's words (`app.knows.kind.<kind>`). */
export type ItemKind = 'about' | 'tone' | 'question' | 'price' | 'policy' | 'document' | 'fact';

/** Where it came from: her website, her three answers, a document she added, or a sentence she wrote. */
export type SourceKind = 'website' | 'answers' | 'document' | 'sentence';

export interface Item {
  id: string;
  kind: ItemKind;
  /** The item's name: the business's own words for a question, price or policy. */
  title: string;
  text: string;
  source: SourceKind;
  /** The site, the file name, or nothing for a sentence. */
  detail: string;
  /** When Reach learned it. */
  at: string;
}

/** The part of the page's profile the website read gives (`Profile` in the store). */
export interface Learned {
  businessName: string;
  line: string;
  tone: string;
  questions: readonly string[];
  source: 'website' | 'questions';
}

/** The site's host, shown as the source ("From lumennotes.example"). */
export const siteHost = new URL(site.url).host;

const READ_AT = '2026-11-14T13:58:00Z';

/** What a team seat costs on her site, in cents; and what she changes it to (the fix journey). */
export const SEAT_CENTS = 400;
export const NEW_SEAT_CENTS = 500;
/** Her pricing, in her site's words: whole dollars, as her site writes them. */
export const pricing = (cents: number): string =>
  `Free for one person. Teams are ${new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(cents / 100)} a person each month.`;
export const PRICING = pricing(SEAT_CENTS);

/** What the site says to the three questions people ask (sample text for the ones C-002 reads). */
const answerTo: Readonly<Record<string, string>> = {
  'Does it work offline?':
    "Yes. Your notes are kept on your device, and they sync when you're back online.",
  'Can I export my notes?': 'Yes. Export everything as text files, any time, from Settings.',
  'How much does it cost?': PRICING,
};
const noAnswer = 'People ask this. Add the answer so Reach can reply.';

/** What C-002 read becomes Reach's first items; a site that couldn't be read gives two. */
export function firstItems(p: Learned): Item[] {
  const website = p.source === 'website';
  const from = {
    source: website ? ('website' as const) : ('answers' as const),
    detail: website ? siteHost : '',
    at: READ_AT,
  };
  return [
    { id: 'about', kind: 'about', title: p.businessName, text: p.line, ...from },
    { id: 'tone', kind: 'tone', title: '', text: p.tone, ...from },
    ...(website
      ? ([
          ...p.questions.map((q, i) => ({
            id: `q${i + 1}`,
            kind: 'question' as const,
            title: q,
            text: answerTo[q] ?? noAnswer,
            ...from,
          })),
          {
            id: 'price',
            kind: 'price' as const,
            title: 'Pricing',
            text: PRICING,
            ...from,
          },
          {
            id: 'refunds',
            kind: 'policy' as const,
            title: 'Refunds',
            text: 'Cancel any time. We refund your last month, no questions asked.',
            ...from,
          },
        ] satisfies Item[])
      : []),
  ];
}

/** The document she adds in the prototype: the file picker is a fake that serves this one. */
export const sampleDocument: Item = {
  id: 'doc-plans',
  kind: 'document',
  title: 'Pricing and plans',
  text: 'A 3-page PDF. Reach uses it when it answers questions about plans.',
  source: 'document',
  detail: 'pricing-and-plans.pdf',
  at: '2026-11-17T09:30:00Z',
};

/** The last draft Reach wrote, and the items it used (so each can be traced to its source). */
export const lastDraft = {
  /** "A reply to Priya Nair" is built by the route; this is who and when. */
  who: 'Priya Nair',
  at: '2026-11-17T16:41:00Z',
  used: ['price', 'tone'] as readonly string[],
};
