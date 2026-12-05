/**
 * The small-business playbooks (brief, Must do: review requests, win back, missed-call text back),
 * which come after the first release (brief, Must do and Later). Maya's list shows them under their
 * own heading, and each says so in place of "Turn on". A text is priced and checked as a text.
 * Sample content, in English.
 */
import type { PlaybookRec } from './playbooks.ts';

/**
 * One text, as a sample: Telnyx's price with the carriers' fees, plus 20% (brief, How it earns,
 * Q19). Numbers and texts come after the first release, so nothing here draws on her balance yet.
 */
export const PER_TEXT_CENTS = 0.84;

export const laterPlaybooks: readonly PlaybookRec[] = [
  {
    id: 'review',
    icon: 'message-square-text',
    name: 'Ask for a review',
    line: 'Three days after someone pays, asks whether they would tell a friend.',
    later: true,
    steps: [
      { id: 'when', kind: 'when', title: 'A payment arrives in Stripe' },
      { id: 'wait', kind: 'do', title: 'Wait three days' },
      {
        id: 'mail',
        kind: 'do',
        title: 'Send "Would you tell a friend about Lumen Notes?"',
        detail: 'From hello@lumennotes.example',
      },
    ],
    waits: { wait: '3d' },
    reach: {
      who: 'Paying customers who agreed to product updates.',
      short: 'Who pays from now on',
    },
    words: 'From your website, in your Lumen Notes email layout, signed by Maya.',
  },
  {
    id: 'winback',
    icon: 'tag',
    name: 'Win back who stopped paying',
    line: 'Offers a month free to anyone who cancels.',
    later: true,
    steps: [
      { id: 'when', kind: 'when', title: 'Someone cancels in Stripe' },
      { id: 'mail', kind: 'do', title: 'Send "A month of Lumen Notes on us"' },
    ],
    reach: { who: 'People who cancel and agreed to offers.', short: 'Who cancels from now on' },
    words: 'From your website, in your Lumen Notes email layout.',
  },
  {
    id: 'missed',
    icon: 'bell',
    name: 'Missed-call text back',
    line: 'Texts back anyone whose call you miss.',
    later: true,
    channel: 'text',
    steps: [
      { id: 'when', kind: 'when', title: 'A call to your number is missed' },
      { id: 'text', kind: 'do', title: 'Text them back within a minute' },
    ],
    reach: {
      who: 'Anyone who calls your business number, unless they texted STOP.',
      short: 'Anyone whose call you miss',
    },
    words:
      'From your business hours and what Reach knows, with the STOP line every text ends with.',
  },
];
