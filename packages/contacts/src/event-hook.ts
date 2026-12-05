import { type Ctx, hookPoint } from '@buffcore/server';
import { EVENT_TAKEN, type EventOrigin } from './vocabulary.ts';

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
  /** What it carried (C-135): facts her emails can use, a number kept as one. */
  properties: Readonly<Record<string, string | number | boolean>>;
  /** Who it came from (C-136): her product, Stripe or her waitlist. A flow's start names one. */
  origin: EventOrigin;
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
