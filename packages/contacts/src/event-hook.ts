import { type Ctx, hookPoint } from '@buffcore/server';
import { EVENT_TAKEN } from './vocabulary.ts';

/** An event her product sent, as whoever listens gets it: what it is called, who it is about, which row it is, and when. */
export interface EventTaken {
  accountId: string;
  /** The name her product gave it (`signed_up`), checked against `EVENT_NAME`. */
  name: string;
  personId: string;
  created: boolean;
  /** The event's own ID in `contacts_event`. */
  eventId: string;
  at: Date;
}

/**
 * Every event received is handed to each answer, in order, inside the write that took it (`ctx.em` is
 * that transaction): what an answer writes commits with the event or not at all, and an answer that throws
 * refuses the event. No answers, no effect. Packages answer by name in `contributes`
 * (`{ to: 'contacts.event_taken', answer }`), so `contacts` knows nothing of them.
 */
export const onEventTaken = hookPoint<(ctx: Ctx, event: EventTaken) => Promise<void>>(
  EVENT_TAKEN,
  'all',
);
