/**
 * C-036's sample data: the three updates sent once, each with what it says to start an update
 * (C-013) and its words already written. The launch and the beta ask go to her beta users who agreed
 * to product updates, through the update card (C-014, C-015); the investor update goes one email
 * each, from her own address, to the people she marked Investor, from last month's update and her
 * numbers. Made up, never real.
 */

export type OnceId = 'launch' | 'investor' | 'beta-feedback';

export interface OnceDraft {
  id: OnceId;
  /** What "What do you want to tell people?" says when it starts the update. */
  intent: string;
  subject: string;
  body: string;
  /** The address it goes from: her shared hello@, or her own for the investor update. */
  line: string;
  /**
   * Who it reaches, when the playbook's own reach is its flow's: Beta feedback's is "when someone
   * joins" (PLAY-06), and this, everyone in her beta now.
   */
  who?: string;
}

export const onceDrafts: readonly OnceDraft[] = [
  {
    id: 'launch',
    intent: 'Tell everyone Lumen Notes for Teams is here.',
    subject: 'Lumen Notes for Teams is here',
    body: 'Hi {first name},\n\nToday we are opening Lumen Notes for Teams: shared notes that sort themselves, so your whole team finds things by asking.\n\nYou have had Lumen Notes from the start, so you can bring your team in now, from Settings, then Team.\n\nReply and tell me what your team would use it for. I read every one.',
    line: 'hello@lumennotes.example',
  },
  {
    id: 'investor',
    intent: 'Send my investors the November update.',
    subject: 'Lumen Notes: November update',
    body: 'Hi {first name},\n\nNovember in three lines: 41 paying customers, 6 more than in October; $1,230 a month, up $180; and Lumen Notes for Teams opens to its waitlist next week.\n\nWhat went well: the CSV export, which beta users asked for most.\nWhat I need: an intro to anyone running a team of 10 to 50 who takes notes in meetings.\n\nMaya',
    line: 'maya@lumennotes.example',
  },
  {
    id: 'beta-feedback',
    intent: 'Ask my beta users one question.',
    subject: 'One question about Lumen Notes',
    body: 'Hi {first name},\n\nYou have been in the Lumen Notes beta from the start. What is the one thing you wish it did? One line back is plenty.\n\nI read every reply myself.',
    line: 'hello@lumennotes.example',
    who: 'Your beta users who agreed to product updates. Nobody who asked you to stop.',
  },
];

export const onceById = (id: OnceId): OnceDraft | undefined => onceDrafts.find((d) => d.id === id);

/** Last month's investor update, which this one starts from. */
export const lastInvestorUpdate = {
  subject: 'Lumen Notes: October update',
  sentAt: '2026-10-30T16:00:00Z',
};

/**
 * Her numbers for the month, from Stripe and from Reach: what the investor update fills in. Money
 * in cents, so the screen formats it in her language.
 */
export const investorNumbers = [
  { id: 'paying', now: 41, change: 6, money: false },
  { id: 'revenue', now: 123000, change: 18000, money: true },
] as const;

/** The investor update goes once a month: one email each, sent once in the prototype. */
export const INVESTOR_SEND_ID = 'investor-update';
