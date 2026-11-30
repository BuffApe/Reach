/**
 * C-024's sample data: what can buzz a teammate's phone, and the quiet hours it starts with. A
 * push says only that something needs them, never the words of a message. Made up.
 */

/** What can buzz her phone, in the order the screen lists them. */
export type AlertKind = 'mine' | 'mention' | 'reminder' | 'handed' | 'paused' | 'milestone';

export const alertKinds: readonly { id: AlertKind }[] = [
  { id: 'mine' },
  { id: 'mention' },
  { id: 'reminder' },
  { id: 'handed' },
  { id: 'paused' },
  { id: 'milestone' },
];

/** The milestone the sample names: "100 confirmed". */
export const MILESTONE = 100;

/** Quiet hours on her phone, in her time: nothing buzzes from 9 PM to 7 AM. */
export const QUIET_HOURS = { from: '21:00', to: '07:00' } as const;
