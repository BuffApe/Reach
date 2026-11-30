/**
 * C-023's sample data, the results side: the replies to the CSV export update, each linked to it,
 * with the kind it was taken as. An unsubscribe or a stop is honored at once; every other reply
 * lands in the inbox as a conversation. Made up, never real; the words are theirs, not the app's.
 */

/** What a reply was taken as (C-074's two, and everything else). */
export type ReplyKind = 'unsubscribe' | 'stop' | 'conversation';

export interface Reply {
  id: string;
  /** Who wrote it: a person in her list who got the update. */
  person: string;
  kind: ReplyKind;
  /** What they wrote, the first line. */
  words: string;
  at: string;
  /** The conversation it became, for a reply that is not an unsubscribe or a stop. */
  conversation?: string;
}

/** In the order they came; a results page shows as many as it counts. */
export const replies: readonly Reply[] = [
  {
    id: 'reply-1',
    person: '01928c6e-7000-7000-8000-000000000101',
    kind: 'conversation',
    words: 'Does the export keep my tags? I sort everything by them.',
    at: '2026-11-19T15:40:00Z',
    conversation: 'conversation-priya-tags',
  },
  {
    id: 'reply-2',
    person: '01928c6e-7000-7000-8000-000000001016',
    kind: 'unsubscribe',
    words: 'Please unsubscribe me.',
    at: '2026-11-19T16:05:00Z',
  },
  {
    id: 'reply-3',
    person: '01928c6e-7000-7000-8000-000000000105',
    kind: 'conversation',
    words: 'Exactly what I needed. Can it run every week by itself?',
    at: '2026-11-19T18:22:00Z',
    conversation: 'conversation-dana-weekly',
  },
  {
    id: 'reply-4',
    person: '01928c6e-7000-7000-8000-000000001002',
    kind: 'stop',
    words: 'STOP',
    at: '2026-11-20T13:10:00Z',
  },
];
