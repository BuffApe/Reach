// The templates list (C-069) as its scenes show it: each template by purpose, how many it sent since
// the workspace began and when it last went (from the sends list), and the flow that uses it.
// Sample text, in English.
import { dayTime } from '../apps/app/src/screens/formats.ts';
import { NOW } from './data/ledger.ts';
import { templateById } from './data/templates.ts';

/**
 * A row's one meta line, as the live screen says it (SEND-14): how many it sent and when it last
 * went (this year's day with no year), then the flows that use it; one her product starts says so
 * first, in place of a chip.
 */
const metaOf = (id: string, flow?: string, started = false) => {
  const last = templateById(id)?.last;
  const sent = last
    ? `${last.count} sent · last ${dayTime('en-US', last.at, Date.parse(NOW))}`
    : 'Not sent yet';
  const used = flow ? `used by ${flow}` : 'no flow uses it yet';
  return `${started ? 'Your product starts it · ' : ''}${sent} · ${used}`;
};
const row = (id: string, name: string, flow?: string) => ({ id, name, last: metaOf(id, flow) });
/** A receipt, a code or a reset: her product starts it. */
const started = (id: string, name: string, flow?: string) => ({
  id,
  name,
  last: metaOf(id, flow, true),
});

export const groups = [
  {
    purpose: 'sales',
    rows: [
      row('intro', 'Intro to a lead'),
      row('trial-nudge', 'Trial ended', 'Follow up after a trial ends'),
      row('trial-follow-up', 'Trial follow-up'),
    ],
  },
  {
    purpose: 'newsletter',
    rows: [row('monthly', 'Monthly notes')],
  },
  {
    purpose: 'transactional',
    rows: [
      started('receipt', 'Receipt', 'Receipt for every paid order'),
      started('reset', 'Password reset'),
      started('code', 'Login code'),
    ],
  },
  {
    purpose: 'support',
    rows: [row('refund', 'Refund reply')],
  },
  {
    purpose: 'updates',
    rows: [
      row('welcome', 'Welcome', 'Welcome new people'),
      row('thanks', 'Thank-you', 'Thank someone who pays'),
      row('dark-mode', 'Dark mode email', 'Dark mode email'),
      row('csv-live', 'The CSV export is live'),
    ],
  },
];
