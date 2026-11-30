/**
 * What a person is to the business (C-115, Q18): one kind each, and tags hold the rest. A person
 * with none is New until a member picks one. Made up, never real.
 */

/** The kinds, in the order the picker lists them. */
export const KINDS = [
  'customer',
  'investor',
  'partner',
  'supplier',
  'candidate',
  'advisor',
  'press',
  'personal',
  'other',
] as const;

export type Kind = (typeof KINDS)[number];

/** A kind, or New for someone nobody has sorted yet: what a row, a header and a filter say. */
export type KindOrNew = Kind | 'new';

/**
 * The AI's suggestion for someone still New (C-022's sort): a kind and why, waiting for a member.
 * It never sets the kind alone.
 */
export interface KindSuggestion {
  id: string;
  /** The person it is about. */
  person: string;
  kind: Kind;
  /** What it read, in a line: the AI's own words, kept as it wrote them. */
  why: string;
  at: string;
}

/** Lena wrote about the designer role with her portfolio: a candidate, it thinks. */
export const kindSuggestions: readonly KindSuggestion[] = [
  {
    id: '01928c6e-7000-7000-8000-000000000301',
    person: '01928c6e-7000-7000-8000-000000000106',
    kind: 'candidate',
    why: 'Sent a portfolio and asked about starting in January, three days a week.',
    at: '2026-11-13T16:01:00Z',
  },
];
