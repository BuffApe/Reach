// Team push alerts (C-024): what buzzes her phone, on, all off, the phone not allowing them, offline,
// and More with its row. An update's replies with their kind (C-023): each honored at once or a
// conversation. Sample text, in English.
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';
import { paused, results } from './scenes-results.ts';

const kinds = ['mine', 'mention', 'reminder', 'handed', 'paused', 'milestone'].map((id) => ({
  id,
  on: true,
}));
const alerts = {
  ...shell,
  kinds,
  none: false,
  phone: 'allowed',
  quiet: { on: true, from: '21:00', to: '07:00' },
  address: 'maya@lumennotes.example',
  milestone: '100',
  onKind: tap,
  onAll: tap,
  onQuiet: tap,
  onQuietFrom: tap,
  onQuietTo: tap,
  onAllow: tap,
};

const more = {
  ...shell,
  address: 'ready',
  business: 'Lumen Notes',
  onBalance: tap,
  onLines: tap,
  onKnows: tap,
  onTeam: tap,
  onPostal: tap,
  onAddress: tap,
  onBusiness: tap,
  onAlerts: tap,
  onSettings: tap,
};

const framed = (
  f: 'tablet' | 'desktop',
  key: string,
  title: string,
  view: string,
  props: Record<string, unknown>,
) => ({ ...one(key, title, view as 'ShellAlertsView', props), frame: f }) as Scene;

export const alertsScenes: Scene[] = [
  ...withStates('team-push-alerts', 'Alerts · on', 'ShellAlertsView', alerts),
  one('team-push-alerts-some', 'Alerts · milestones off, quiet hours off', 'ShellAlertsView', {
    ...alerts,
    kinds: kinds.map((k) => ({ ...k, on: k.id !== 'milestone' })),
    quiet: { ...alerts.quiet, on: false },
  }),
  one('team-push-alerts-off', 'Alerts · all off', 'ShellAlertsView', { ...alerts, none: true }),
  one('team-push-alerts-blocked', 'Alerts · the phone hasn’t allowed them', 'ShellAlertsView', {
    ...alerts,
    phone: 'blocked',
  }),
  one('team-push-alerts-more', 'More · with Alerts', 'ShellMoreView', more),
  framed('desktop', 'team-push-alerts-desktop', 'Alerts · computer', 'ShellAlertsView', alerts),
];

/** The four replies, as the results list them: who, their words, when, and what each became. */
const replies = [
  {
    id: 'reply-1',
    name: 'Priya Nair',
    kind: 'conversation',
    words: 'Does the export keep my tags? I sort everything by them.',
    time: 'Nov 19, 10:40 AM',
  },
  {
    id: 'reply-2',
    name: 'Jonas Berg',
    kind: 'unsubscribe',
    words: 'Please unsubscribe me.',
    time: 'Nov 19, 11:05 AM',
  },
  {
    id: 'reply-3',
    name: 'Dana Whitfield',
    kind: 'conversation',
    words: 'Exactly what I needed. Can it run every week by itself?',
    time: 'Nov 19, 1:22 PM',
  },
  { id: 'reply-4', name: 'Theo Park', kind: 'stop', words: 'STOP', time: 'Nov 20, 8:10 AM' },
];
const repliesNote =
  'Replies to hello@lumennotes.example land in your inbox, each linked to this update. An unsubscribe or a stop is honored at once.';
const remember = {
  ...results,
  lists: results.lists.filter((l) => l.id !== 'replied'),
  repliesNote,
  replies,
  onReply: tap,
};

export const repliesScenes: Scene[] = [
  one(
    'replies-remember',
    'Results · the replies, each with its kind',
    'ShellUpdateResultsView',
    remember,
  ),
  one('replies-remember-paused', 'Results · paused, with its replies', 'ShellUpdateResultsView', {
    ...paused,
    lists: paused.lists.filter((l) => l.id !== 'replied'),
    repliesNote,
    replies: replies.slice(0, 2),
    onReply: tap,
  }),
  framed(
    'desktop',
    'replies-remember-desktop',
    'Results · replies · computer',
    'ShellUpdateResultsView',
    remember,
  ),
];

export const alertsFlows = [
  {
    key: 'team-push-alerts',
    title: 'What buzzes my phone',
    steps: [
      { scene: 'team-push-alerts-more', caption: 'More has a row for alerts.' },
      { scene: 'team-push-alerts', caption: 'Six kinds, quiet hours, and no message words.' },
      { scene: 'team-push-alerts-some', caption: 'Each kind turns off on its own.' },
      {
        scene: 'team-push-alerts-off',
        caption: 'All off: nothing buzzes, all still waits in Reach.',
      },
      {
        scene: 'team-push-alerts-blocked',
        caption: 'The phone said no: one line and the way to allow.',
      },
      { scene: 'team-push-alerts-offline', caption: 'Offline: it says changes wait.' },
    ],
  },
  {
    key: 'replies-remember',
    title: 'Replies remember what they answered',
    steps: [
      { scene: 'replies-remember', caption: 'Each reply by name, with what it was taken as.' },
      { scene: 'replies-remember-paused', caption: 'The same while sending is paused.' },
    ],
  },
];
