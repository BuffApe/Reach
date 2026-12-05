// Keeping her provider for some inboxes (C-117): inside "Receive mail here" on /setup/domain, in
// each state the change names, for Google Workspace, Microsoft 365 and Zoho Mail, on a phone and
// at 1440, and the flows through them. The route comes first and freeing up last.

import en from '../apps/app/src/i18n/en.ts';
import type { ReceiveProps } from '../apps/app/src/screens/DomainReceive.tsx';
import type {
  SplitAddress,
  SplitProps,
  SplitState,
} from '../apps/app/src/screens/SplitDelivery.tsx';
import {
  elsewhere,
  mailToday,
  receiveHost,
  receiveRecord,
  SUBDOMAIN,
  UNKNOWN_LOCAL,
} from './data/domain-receive.ts';
import { sesRecords } from './data/domain-records.ts';
import { fromOf, linesOf } from './data/mail-from-you.ts';
import { maya } from './data/maya.ts';
import { samHue } from './data/send-as.ts';
import { familyOf, splitDomains, TEST_LOCAL } from './data/split-delivery.ts';
import type { DomainStatus } from './domain-store.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { at, domain } from './scenes-domain.ts';
import { more } from './scenes-shell.ts';

const MAYA: SplitAddress = {
  address: 'maya@',
  owner: 'Maya',
  face: { name: 'Maya Torres', hue: maya.hue },
  kept: true,
};
const SAM: SplitAddress = {
  address: 'sam@',
  owner: 'Sam',
  face: { name: 'Sam Okafor', hue: samHue },
  kept: true,
};

/** J10's team: her own address and Sam's stay at the provider; the two they share come here. */
const team: SplitAddress[] = [
  MAYA,
  SAM,
  { address: 'hello@', kept: false },
  { address: 'support@', kept: false },
];

/** Sam lets his own address come here too: it lands with him, by his face. */
const samHere: SplitAddress[] = team.map((a) => (a === SAM ? { ...a, kept: false } : a));

const MICROSOFT = splitDomains.find((d) => d.id === 'microsoft')?.name ?? elsewhere.name;
const ZOHO = splitDomains.find((d) => d.id === 'zoho')?.name ?? elsewhere.name;

/** The split part as the store leaves it, for a domain whose mail is at a provider today. */
function split(state: SplitState, extra: Partial<SplitProps> = {}, name = elsewhere.name) {
  const provider = mailToday(name)?.provider ?? elsewhere.today.provider;
  return {
    state,
    chosen: true,
    provider,
    family: familyOf(provider),
    domain: name,
    host: receiveRecord(name).value ?? '',
    addresses: team,
    open: 0,
    test: `${TEST_LOCAL}@${name}`,
    undo: false,
    onPick: tap,
    onKept: tap,
    onStart: tap,
    onStep: tap,
    onSend: tap,
    onLook: tap,
    onFreed: tap,
    onChange: tap,
    onUndo: tap,
    onRemoved: tap,
    ...extra,
  } satisfies SplitProps;
}

/**
 * The whole page: its sending records where they stand, each line on its domain with its name
 * (C-139), and receiving with the split under them.
 */
function page(s: SplitProps, send: DomainStatus = 'ready') {
  const p = at(send);
  const records = p.records.map((r) => ({ ...r, name: r.name.replace(domain.name, s.domain) }));
  const host = receiveHost(s.domain, 'subdomain', SUBDOMAIN);
  const r = receiveRecord(host);
  const receive: ReceiveProps = {
    state: 'off',
    way: 'subdomain',
    domain: s.domain,
    host,
    example: `maya@${host}`,
    sub: SUBDOMAIN,
    record: {
      id: r.id,
      purpose: en['app.domain.purpose.receive'],
      type: r.type,
      name: r.name,
      value: r.value,
      priority: r.priority,
    },
    n: sesRecords.length + 1,
    today: mailToday(s.domain),
    routes: [],
    catchAll: false,
    unknown: `${UNKNOWN_LOCAL}@${s.domain}`,
    onWay: tap,
    onSub: tap,
    onStart: tap,
    onConfirm: tap,
    onChange: tap,
    onCatchAll: tap,
    split: s,
  };
  const from = fromOf(s.domain, linesOf(true));
  return { ...p, name: s.domain, sender: `maya@${s.domain}`, from, records, receive };
}

/** At 1440, over More, which says her address is ready. */
const wide = (key: string, title: string, task: object): Scene =>
  ({
    ...one(key, title, 'ShellDomainTaskView', {
      ...shell,
      behind: { ...more, address: 'ready' },
      task: { ...task, onClose: tap, onRetry: tap },
    }),
    frame: 'admin',
  }) as Scene;

const T = 'Keep Google Workspace';
const M = 'Keep Microsoft 365';
const Z = 'Keep Zoho Mail';
const D = 'DomainView';

export const splitScenes: Scene[] = [
  one('split-delivery', `${T}, which addresses stay, and the map`, D, page(split('off'))),
  one('split-delivery-offline', `${T}, which addresses stay · offline`, D, {
    ...page(split('off')),
    offline: true,
  }),
  one('split-delivery-steps', `${T}, step 1: Reach as a mail server`, D, page(split('steps'))),
  one('split-delivery-steps-route', `${T}, step 2: route only hello@ and support@`, D, {
    ...page(split('steps', { open: 1 })),
  }),
  one('split-delivery-waiting', `${T}, waiting for the test mail`, D, {
    ...page(split('waiting', { open: null })),
  }),
  one('split-delivery-failed', `${T}, the test mail sent back`, D, {
    ...page(split('failed', { open: 1, why: 'returned' })),
  }),
  one('split-delivery-free', `${T}, the test came through: free them up`, D, {
    ...page(split('free', { open: 2 })),
  }),
  one('split-delivery-free-change', `${T}, Change once the route works`, D, {
    ...page(split('free', { open: 2, undo: true })),
  }),
  one('split-delivery-on', `${T}, working`, D, page(split('on', { open: null }))),
  one('split-delivery-undo', `${T}, working, how to undo it`, D, {
    ...page(split('on', { open: null, undo: true })),
  }),
  one('split-delivery-on-sam', `${T}, working, with Sam’s own address here`, D, {
    ...page(split('on', { open: null, addresses: samHere })),
  }),
  one('split-delivery-sending', `${T}, the test waits for sending`, D, {
    ...page(split('steps', { open: 1 }), 'records'),
  }),
  one('split-delivery-microsoft', `${M}, step 1: the connector`, D, {
    ...page(split('steps', { open: 0 }, MICROSOFT)),
  }),
  one('split-delivery-microsoft-rule', `${M}, step 2: a rule for hello@ and support@`, D, {
    ...page(split('steps', { open: 1 }, MICROSOFT)),
  }),
  one('split-delivery-microsoft-relay', `${M}, step 3: Internal relay`, D, {
    ...page(split('steps', { open: 2 }, MICROSOFT)),
  }),
  one('split-delivery-microsoft-failed', `${M}, the test mail lost`, D, {
    ...page(split('failed', { open: 0, why: 'silent' }, MICROSOFT)),
  }),
  one('split-delivery-microsoft-returned', `${M}, sent back: still Authoritative`, D, {
    ...page(split('failed', { open: 2, why: 'returned' }, MICROSOFT)),
  }),
  one('split-delivery-zoho', `${Z}, step 1: the host to paste`, D, {
    ...page(split('steps', { open: 0 }, ZOHO)),
  }),
  one('split-delivery-zoho-route', `${Z}, step 2: only these addresses`, D, {
    ...page(split('steps', { open: 1 }, ZOHO)),
  }),
  one('split-delivery-zoho-waiting', `${Z}, not here yet, inside the hour`, D, {
    ...page(split('waiting', { open: null, looked: true }, ZOHO)),
  }),
  one('split-delivery-zoho-failed', `${Z}, the test mail lost`, D, {
    ...page(split('failed', { open: 0, why: 'silent' }, ZOHO)),
  }),
  one('split-delivery-zoho-on', `${Z}, working`, D, {
    ...page(split('on', { open: null }, ZOHO)),
  }),
  wide('split-delivery-desktop', `${T} · 1440, which addresses stay`, page(split('off'))),
  wide('split-delivery-desktop-steps', `${T} · 1440, step 2: the route`, {
    ...page(split('steps', { open: 1 })),
  }),
  wide('split-delivery-desktop-waiting', `${T} · 1440, waiting for the test mail`, {
    ...page(split('waiting', { open: null })),
  }),
  wide('split-delivery-desktop-failed', `${T} · 1440, the test mail sent back`, {
    ...page(split('failed', { open: 1, why: 'returned' })),
  }),
  wide('split-delivery-desktop-on', `${T} · 1440, working`, {
    ...page(split('on', { open: null })),
  }),
];

export const splitFlows = [
  {
    key: 'split-delivery',
    title: 'Keep Google Workspace for some inboxes',
    steps: [
      {
        scene: 'split-delivery',
        caption: 'Maya and Sam keep their inboxes; the map says hello@ and support@ come here.',
      },
      { scene: 'split-delivery-steps', caption: 'The route first: Reach as a mail server.' },
      {
        scene: 'split-delivery-steps-route',
        caption: 'Only hello@, support@ and the test address go to Reach.',
      },
      { scene: 'split-delivery-waiting', caption: 'A test mail goes to an address nobody has.' },
      {
        scene: 'split-delivery-failed',
        caption: 'Google sent it back: step 2 opens with the fix.',
      },
      {
        scene: 'split-delivery-free',
        caption: 'It came through: only now free up hello@ and support@.',
      },
      { scene: 'split-delivery-on', caption: 'Working: where each address lands.' },
      { scene: 'split-delivery-undo', caption: 'Undo puts the addresses back first.' },
    ],
  },
  {
    key: 'split-delivery-microsoft',
    title: 'Keep Microsoft 365 for some inboxes',
    steps: [
      { scene: 'split-delivery-microsoft', caption: 'A connector, with the host to paste.' },
      {
        scene: 'split-delivery-microsoft-rule',
        caption: 'A rule sends only hello@ and support@ to it.',
      },
      {
        scene: 'split-delivery-microsoft-relay',
        caption: 'Internal relay, so Microsoft passes them on.',
      },
      {
        scene: 'split-delivery-microsoft-failed',
        caption: 'Nothing within the hour: the connector’s host, again.',
      },
      {
        scene: 'split-delivery-microsoft-returned',
        caption: 'Sent back: the domain is still Authoritative.',
      },
    ],
  },
  {
    key: 'split-delivery-zoho',
    title: 'Keep Zoho Mail for some inboxes',
    steps: [
      { scene: 'split-delivery-zoho', caption: 'Zoho’s route, with the host to paste.' },
      { scene: 'split-delivery-zoho-route', caption: 'Only these addresses go to Reach.' },
      { scene: 'split-delivery-zoho-waiting', caption: 'Not here yet: it can take an hour.' },
      { scene: 'split-delivery-zoho-failed', caption: 'Nothing all hour: the host, again.' },
      { scene: 'split-delivery-zoho-on', caption: 'Working: where each address lands.' },
    ],
  },
];
