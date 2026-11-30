// Her postal address (C-063) and the pages her own people see (C-064): the one-time address question
// with the footer it makes, and the unsubscribe and "you're confirmed" pages with no navigation.
// Sample text, in English.
import { WAITING_FLOWS } from './data/facts.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';

const postal = {
  ...shell,
  address: '',
  business: 'Lumen Notes',
  signature: 'Maya · Lumen Notes',
  // The marketing flows that are on, from her flows: they wait until it is saved.
  waits: WAITING_FLOWS,
  onAddress: tap,
  onSave: tap,
  onLook: tap,
};
const address = '12 Main Street, Suite 4\nBrooklyn, NY 11201';

const business = 'Lumen Notes';
const choose = [
  {
    id: 'newsletter',
    label: 'Newsletter',
    about: 'What we are making and what we learned. About once a month.',
    on: true,
  },
  {
    id: 'updates',
    label: 'Product updates',
    about: 'What is new in the product, when it ships.',
    on: true,
  },
  {
    id: 'offers',
    label: 'Offers',
    about: 'Discounts and deals, only now and then.',
    on: false,
  },
];
const page = {
  business,
  email: 'priya.nair@example.com',
  topics: choose,
  status: 'choosing',
  days: '90',
  onToggle: tap,
  onSave: tap,
  onAll: tap,
  onUndo: tap,
};

export const publicScenes: Scene[] = [
  // C-063: the one-time question for the postal address, asked before the first marketing email goes.
  one(
    'gate-fatigue-spam-and-address',
    'Your postal address · the question',
    'ShellPostalView',
    postal,
  ),
  one('postal-filled', 'Your postal address · filled in', 'ShellPostalView', {
    ...postal,
    address,
  }),
  one('postal-saved', 'Your postal address · saved', 'ShellPostalView', {
    ...postal,
    address,
    saved: true,
  }),
  // C-064: what her own people see: her name and the Reach footer, never the app's navigation.
  one(
    'unsubscribe-and-preference-pages',
    'Unsubscribe page · choosing topics',
    'PreferencesView',
    page,
  ),
  one('preferences-saved', 'Unsubscribe page · saved', 'PreferencesView', {
    ...page,
    status: 'saved',
  }),
  one(
    'preferences-unsubscribed',
    'Unsubscribe page · unsubscribed from everything',
    'PreferencesView',
    { ...page, status: 'unsubscribed' },
  ),
  one('preferences-expired', 'Unsubscribe page · an old link', 'PreferencesView', {
    ...page,
    status: 'expired',
  }),
  one('confirmed-page', 'The "you\'re confirmed" page', 'ConfirmedView', {
    business,
    topics: ['Newsletter', 'Product updates'],
    onChoose: tap,
  }),
];

export const publicFlows = [
  {
    key: 'postal-address',
    title: 'Her postal address',
    steps: [
      {
        scene: 'gate-fatigue-spam-and-address',
        caption: 'Asked once: why, who sees it, what waits without it, and the footer it makes.',
      },
      {
        scene: 'postal-saved',
        caption: 'Saved: it goes at the bottom of every email she sends, receipts too.',
      },
    ],
  },
  {
    key: 'her-peoples-pages',
    title: 'What her own people see',
    steps: [
      {
        scene: 'confirmed-page',
        caption: 'After a double opt-in: what they confirmed, and a way to choose.',
      },
      {
        scene: 'unsubscribe-and-preference-pages',
        caption: 'The link in an email footer: choose topics, each with its line.',
      },
      { scene: 'preferences-saved', caption: 'Saved at once.' },
      {
        scene: 'preferences-unsubscribed',
        caption: 'Or stop everything: what stops, what still comes, and Undo.',
      },
      {
        scene: 'preferences-expired',
        caption: 'An old link still lets them stop, and says how long links last.',
      },
    ],
  },
];
