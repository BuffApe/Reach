/**
 * What people did that a flow's "stops for" rule listens to (C-068): a payment Stripe told us about,
 * and a reply to one of her emails. Made up, never real.
 */

export type Did = 'paid' | 'replied';

export interface Activity {
  who: string;
  did: Did;
  at: string;
}

/**
 * Ana's trial ended at 2:18 AM her time; she paid 25 minutes later (the thank-you went then), and
 * replied to it. Dana replied to the trial email.
 */
export const activity: readonly Activity[] = [
  { who: 'Ana Ruiz', did: 'paid', at: '2026-11-18T07:43:00Z' },
  { who: 'Ana Ruiz', did: 'replied', at: '2026-11-18T08:05:00Z' },
  { who: 'Dana Kim', did: 'replied', at: '2026-11-17T19:30:00Z' },
];

/** The first time someone did this since `since`, or undefined. */
export const didSince = (who: string, did: Did, since: string): Activity | undefined =>
  activity.find((a) => a.who === who && a.did === did && a.at >= since);
