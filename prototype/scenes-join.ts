// Sam joins from the invitation (C-124): the page Maya's invitation email opens, with no tabs and no
// rail. The invitation, the code to his address, joined (and with a workspace of his own kept),
// expired, cancelled, for another address and already used, then the shared Home as Sam.
// Sample text, in English.
import { AFTER_SEND, PEOPLE, usd } from './data/facts.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { homeDay } from './scenes-balance.ts';

const join = {
  state: 'invite',
  inviter: { name: 'Maya Torres', first: 'Maya', hue: 32 },
  business: 'Lumen Notes',
  role: 'teammate',
  // The address Sam reads today: the invitation and its code must reach him before he joins.
  email: 'sam.okafor@example.com',
  code: '',
  days: '14',
  onJoin: tap,
  onProvider: tap,
  onCode: tap,
  onConfirm: tap,
  onOpen: tap,
  onAsk: tap,
  onSignIn: tap,
};

const at = (key: string, title: string, props: Record<string, unknown>): Scene =>
  one(key, title, 'JoinView', { ...join, ...props });

export const joinScenes: Scene[] = [
  at('team-join', 'Join · the invitation', {}),
  at('team-join-code', 'Join · the code to his address', { state: 'code', code: '7305' }),
  at('team-join-wrong', 'Join · a code that doesn’t match', {
    state: 'code',
    code: '730541',
    wrongCode: true,
  }),
  at('team-join-joined', 'Join · he joined', { state: 'joined' }),
  at('team-join-own', 'Join · joined, his own workspace kept', {
    state: 'joined',
    ownWorkspace: 'Okafor Studio',
  }),
  at('team-join-expired', 'Join · the invitation expired', { state: 'expired' }),
  // Expired and cancelled have no button (PEOPLE-19): asking happens from another address.
  at('team-join-asked', 'Join · another address, and he asked Maya', {
    state: 'other',
    signedInAs: 'ada.mensah@example.com',
    asked: true,
  }),
  at('team-join-cancelled', 'Join · Maya cancelled it', { state: 'cancelled' }),
  at('team-join-other', 'Join · someone else signed in', {
    state: 'other',
    signedInAs: 'ada.mensah@example.com',
  }),
  at('team-join-used', 'Join · already used', { state: 'used' }),
  at('team-join-offline', 'Join · offline', { offline: true }),
  { ...at('team-join-desktop', 'Join · computer', {}), frame: 'desktop' } as Scene,
  one('team-join-home', 'Join · the shared Home, as Sam', 'ShellHomeView', {
    ...shell,
    name: 'Sam',
    today: homeDay(),
    me: { name: 'Sam Okafor', hue: 205 },
    balance: usd(AFTER_SEND),
    siteRead: true,
    emailSent: true,
    peopleCount: PEOPLE.total,
    domain: 'ready',
    next: 'update',
    onBalance: tap,
    onNext: tap,
    onPeople: tap,
  }),
];

export const joinFlows = [
  {
    key: 'team-join',
    title: 'Maya invites Sam, Sam joins',
    steps: [
      { scene: 'send-as-invite', caption: 'Maya invites Sam, with an address of his own.' },
      { scene: 'team-join', caption: 'Sam opens it: who invited him, to what, as what.' },
      {
        scene: 'team-join-code',
        caption: 'A code to his address signs him in, or makes his account.',
      },
      { scene: 'team-join-joined', caption: 'He is on the team.' },
      { scene: 'team-join-home', caption: 'The shared Home, as Sam.' },
      {
        scene: 'team-join-own',
        caption: 'A workspace of his own is kept, and it says where to switch.',
      },
      { scene: 'team-join-expired', caption: 'Expired: it says to ask Maya again.' },
      { scene: 'team-join-cancelled', caption: 'Cancelled: ask Maya again.' },
      { scene: 'team-join-other', caption: 'Someone else signed in: sign in with his address.' },
      { scene: 'team-join-used', caption: 'Already used: sign in, or ask Maya.' },
    ],
  },
];
