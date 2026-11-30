// The update card's fatigue and spam checks (C-063): who is skipped for too many emails and the
// limit she can change, and what looks like spam in the subject. Sample text, in English.
import { FATIGUE_LIMIT, UPDATE } from './data/facts.ts';
import { fatiguedAt } from './data/topics.ts';
import { one, type Scene } from './scene-kit.ts';
import { audience, card, clear } from './scenes-card-parts.ts';

const fatigue = {
  id: 'fatigue',
  label: 'Not too many emails',
  status: 'warning',
  detail: `Your limit is ${FATIGUE_LIMIT} a week. ${fatiguedAt(FATIGUE_LIMIT)} people already got ${FATIGUE_LIMIT} or more emails from you this week, so they are skipped this time. They get the next one.`,
  fixLabel: 'Change the limit',
  onFix: () => undefined,
};
/** The build blocks spam signals (C-014): Send waits until the subject is changed (SEND-11). */
const spam = {
  id: 'spam',
  label: 'Spam signals',
  status: 'blocked',
  detail: 'The subject shouts (capitals or “!!”). Many inboxes treat that as spam.',
  fixLabel: 'Edit the update',
  onFix: () => undefined,
};
const swap = (id: string, check: object) => clear.map((x) => (x.id === id ? check : x));

export const gateScenes: Scene[] = [
  one(
    'update-card-fatigue',
    'The update · some skipped for too many emails',
    'ShellUpdateCardView',
    {
      ...card,
      people: audience(UPDATE.agreed - fatiguedAt(FATIGUE_LIMIT)),
      facts: { ...card.facts, agreed: String(UPDATE.agreed - fatiguedAt(FATIGUE_LIMIT)) },
      // Said once, in its open check: the To row leaves it out while the check is open (SEND-10).
      fatigued: `${fatiguedAt(FATIGUE_LIMIT)} held back: at your limit of ${FATIGUE_LIMIT} a week`,
      checks: swap('fatigue', fatigue),
    },
  ),
  one('update-card-spam', 'The update · spam in the subject blocks it', 'ShellUpdateCardView', {
    ...card,
    subject: 'FREE MONEY!! Dark mode is here',
    checks: swap('spam', spam),
  }),
];

export const gateFlows = [
  {
    key: 'gate-limits',
    title: 'Too many emails, and spam signals',
    steps: [
      {
        scene: 'update-card-fatigue',
        caption: 'Who is skipped and why, the limit, and where to change it.',
      },
      { scene: 'limits', caption: 'She raises or lowers the most emails one person gets a week.' },
      { scene: 'update-card-spam', caption: 'What looks like spam, and the fix.' },
    ],
  },
];
