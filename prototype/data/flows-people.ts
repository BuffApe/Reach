/**
 * Who a new flow would match (C-068), and her product's events in her own words. Who a flow has
 * reached is the sends list's (`sends.ts`). Made up, never real.
 */

/**
 * The people whose trial ended without paying, today: who a new trial flow would match. Who it may
 * email is checked against what each agreed to (`flows.ts`, `trialMatching`).
 */
export const trialMatches = [
  'Hugo Lambert',
  'Mei Chen',
  'Rosa Alvarez',
  'Felix Braun',
  'Nadia Haddad',
  'Owen Price',
  'Lucia Romano',
  'Tariq Aziz',
  'Elif Kaya',
  'Jonas Berg',
  'Amara Okoye',
  'Sven Larsen',
];

/** Her product's events, as she would say them. */
export const eventWords: Record<string, string> = {
  order_paid: 'an order is paid',
  trial_ended: 'a trial ends',
  week_active: 'someone has used your app for a week',
};

/**
 * What one event said happened, as her product describes it: for the list of the latest events, and
 * why a flow stopped for someone (C-138, "Finished setup").
 */
export const eventDone: Record<string, string> = {
  order_paid: 'Paid for an order',
  trial_ended: 'Trial ended without paying',
  setup_done: 'Finished setup',
  note_created: 'Made a first note',
  upgraded: 'Upgraded',
};
