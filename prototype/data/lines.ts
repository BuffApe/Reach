/** Milestone 2's lines (C-060): everything the business talks through. Email addresses only for now. */

/** What a line is for, in her words. */
export type Purpose = 'sales' | 'support' | 'signups' | 'own';
export const purposes: readonly Purpose[] = ['sales', 'support', 'signups', 'own'];

/** When a line answers: any time, or weekdays between two hours (24-hour "HH:MM", in her time zone). */
export type Hours = { kind: 'any' } | { kind: 'weekdays'; from: string; to: string };

export interface Message {
  id: string;
  direction: 'in' | 'out';
  /** The other person, or her own name for the first email to herself. */
  who: string;
  subject: string;
  at: string;
}

export interface Line {
  id: string;
  /** The part before the @; the part after it is her domain (or the shared one). */
  local: string;
  purpose: Purpose;
  hours: Hours;
  /** Used for login codes: it says so, and keeps those codes to its owner. */
  loginCodes?: boolean;
  messages: readonly Message[];
}

/** Before her domain is ready, everything goes from one Reach address (the first email already did). */
export const shared: Line = {
  id: 'shared',
  local: 'lumen-notes',
  purpose: 'own',
  hours: { kind: 'any' },
  messages: [
    {
      id: 'm-shared-1',
      direction: 'out',
      who: 'Maya Torres',
      subject: 'Welcome to Lumen Notes',
      at: '2026-11-14T14:02:00Z',
    },
  ],
};
/** The domain the shared address lives on. */
export const sharedDomain = 'send.reach.example';

/** Hello, support and her own name: they come with her domain, in this order. */
export const own: readonly Line[] = [
  {
    id: 'hello',
    local: 'hello',
    purpose: 'sales',
    hours: { kind: 'any' },
    loginCodes: true,
    messages: [
      {
        id: 'm-hello-1',
        direction: 'in',
        who: 'Priya Nair',
        subject: 'Question about pricing',
        at: '2026-11-17T16:20:00Z',
      },
      {
        id: 'm-hello-2',
        direction: 'out',
        who: 'Priya Nair',
        subject: 'Re: Question about pricing',
        at: '2026-11-17T16:41:00Z',
      },
    ],
  },
  {
    id: 'support',
    local: 'support',
    purpose: 'support',
    hours: { kind: 'weekdays', from: '09:00', to: '17:00' },
    messages: [
      {
        id: 'm-support-1',
        direction: 'in',
        who: 'Tomas Rivera',
        subject: "I can't find my notes",
        at: '2026-11-17T14:05:00Z',
      },
    ],
  },
  { id: 'maya', local: 'maya', purpose: 'own', hours: { kind: 'any' }, messages: [] },
];

/** Addresses she can add once her domain is ready, one at a time. */
export const addable: readonly Line[] = [
  { id: 'signup', local: 'signup', purpose: 'signups', hours: { kind: 'any' }, messages: [] },
  { id: 'news', local: 'news', purpose: 'sales', hours: { kind: 'any' }, messages: [] },
];
