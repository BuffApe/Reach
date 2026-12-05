// Her own domain receives (C-101): "Receive mail here" under the sending records, in each state the
// change names, on a phone, a tablet and a computer, and the flows through them.

import en from '../apps/app/src/i18n/en.ts';
import type { ReceiveProps } from '../apps/app/src/screens/DomainReceive.tsx';
import { listOf } from '../apps/app/src/screens/formats.ts';
import {
  elsewhere,
  receiveHost,
  receiveRecord,
  SUBDOMAIN,
  UNKNOWN_LOCAL,
  wrongFound,
} from './data/domain-receive.ts';
import { sesRecords } from './data/domain-records.ts';
import { FROM_LOCAL, fromOf, linesOf } from './data/mail-from-you.ts';
import { workspace } from './data/maya.ts';
import type { DomainStatus } from './domain-store.ts';
import type { ReceiveStatus } from './receive-store.ts';
import { one, type Scene, shell, tap } from './scene-kit.ts';
import { at, domain } from './scenes-domain.ts';
import { more } from './scenes-shell.ts';

type Way = ReceiveProps['way'];

/** J10's team on her domain: the lines that come with it (hello@, support@, hers) and Sam's own. */
const team = linesOf(true);

/**
 * Where each address lands, from the same lines the sender list draws (C-139): a person's own to
 * them, by first name and face, and the shared ones together to Shared, with the mark (C-144).
 */
const routes = [
  ...team.flatMap((a) =>
    a.person
      ? [{ addresses: `${a.local}@`, to: a.person.name.split(' ')[0] ?? '', face: a.person }]
      : [],
  ),
  {
    addresses: listOf(
      team.filter((a) => !a.person).map((a) => `${a.local}@`),
      'en-US',
    ),
    to: en['app.domain.receive.to.shared'],
    mark: workspace.name,
  },
];

/** The receiving part as the store's fake DNS left it, for her domain and the way she picked. */
function receive(state: ReceiveStatus, way: Way = 'domain', name = domain.name): ReceiveProps {
  const host = receiveHost(name, way, SUBDOMAIN);
  const r = receiveRecord(host);
  const today = name === elsewhere.name ? elsewhere.today : undefined;
  return {
    state,
    way,
    domain: name,
    host,
    example: `maya@${SUBDOMAIN}.${name}`,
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
    found: state !== 'wrong' ? undefined : today && way === 'domain' ? today.value : wrongFound,
    today,
    routes,
    catchAll: false,
    unknown: `${UNKNOWN_LOCAL}@${host}`,
    onWay: tap,
    onSub: tap,
    onStart: tap,
    onConfirm: tap,
    onChange: tap,
    onCatchAll: tap,
  };
}

/** The whole page: the sending records where they stand, each line's name, and receiving under them. */
const page = (send: DomainStatus, rec: ReceiveProps) => ({
  ...at(send),
  from: fromOf(domain.name, team),
  receive: rec,
});

/** A domain that already gets its mail at Google Workspace: its sending records, under its name. */
const hq = (state: ReceiveStatus, way: Way = 'domain') => {
  const p = at('ready');
  const records = p.records.map((r) => ({
    ...r,
    name: r.name.replace(domain.name, elsewhere.name),
  }));
  const rec = receive(state, way, elsewhere.name);
  const sender = `${FROM_LOCAL}@${elsewhere.name}`;
  return {
    ...p,
    name: elsewhere.name,
    sender,
    from: fromOf(elsewhere.name, team),
    records,
    receive: rec,
  };
};

/** Over More, which says her address is ready: sending is, and receiving comes after it here. */
const framed = (key: string, title: string, frame: 'tablet' | 'desktop', task: object): Scene =>
  ({
    ...one(key, title, 'ShellDomainTaskView', {
      ...shell,
      behind: { ...more, address: 'ready' },
      task: { ...task, onClose: tap, onRetry: tap },
    }),
    frame,
  }) as Scene;

const T = 'Your address · receive';
const G = 'Your address · Google Workspace today';

// The page loads once for sending and receiving, so its loading and error scenes are sending's
// (sending-domain-loading, sending-domain-error); offline differs here, so it stays.
export const receiveScenes: Scene[] = [
  one('domain-receives', `${T}, not yet`, 'DomainView', page('records', receive('off'))),
  one('domain-receives-offline', `${T}, not yet · offline`, 'DomainView', {
    ...page('records', receive('off')),
    offline: true,
  }),
  one('domain-receives-subdomain', `${T}, a subdomain`, 'DomainView', {
    ...page('records', receive('off', 'subdomain')),
  }),
  one('domain-receives-pending', `${T}, its record beside the others`, 'DomainView', {
    ...page('records', receive('records')),
  }),
  one('domain-receives-checking', `${T}, checking them all`, 'DomainView', {
    ...page('checking', receive('records')),
  }),
  one('domain-receives-waiting', `${T}, not seen yet`, 'DomainView', {
    ...page('ready', receive('waiting')),
  }),
  one('domain-receives-wrong', `${T}, wrong after an hour`, 'DomainView', {
    ...page('ready', receive('wrong')),
  }),
  one('domain-receives-on', `${T}, receiving`, 'DomainView', page('ready', receive('on'))),
  one('domain-receives-catch-all', `${T}, catching everything else`, 'DomainView', {
    ...page('ready', { ...receive('on'), catchAll: true }),
  }),
  one('domain-receives-subdomain-on', `${T}, receiving on a subdomain`, 'DomainView', {
    ...page('ready', receive('on', 'subdomain')),
  }),
  one('domain-receives-elsewhere', `${G}, the choice`, 'DomainView', hq('off', 'subdomain')),
  one('domain-receives-elsewhere-move', `${G}, before mail leaves it`, 'DomainView', {
    ...hq('elsewhere'),
  }),
  one('domain-receives-elsewhere-records', `${G}, the record that replaces its own`, 'DomainView', {
    ...hq('records'),
  }),
  one('domain-receives-elsewhere-wrong', `${G}, its record still there`, 'DomainView', {
    ...hq('wrong'),
  }),
  one('domain-receives-elsewhere-on', `${G}, moved and receiving`, 'DomainView', hq('on')),
  framed('domain-receives-tablet', `${T} · tablet, not seen yet`, 'tablet', {
    ...page('ready', receive('waiting')),
  }),
  framed('domain-receives-desktop', `${T} · computer, receiving`, 'desktop', {
    ...page('ready', receive('on')),
  }),
];

export const receiveFlows = [
  {
    key: 'domain-receives',
    title: 'Receive mail on her own domain',
    steps: [
      {
        scene: 'domain-receives',
        caption: 'Under the sending records: where mail should come in.',
      },
      { scene: 'domain-receives-pending', caption: 'One more record, numbered with the rest.' },
      { scene: 'domain-receives-waiting', caption: 'Not seen yet: up to an hour.' },
      {
        scene: 'domain-receives-wrong',
        caption: 'An hour later it points elsewhere: what to paste.',
      },
      {
        scene: 'domain-receives-on',
        caption: 'Mail comes in; each address lands where it belongs.',
      },
      {
        scene: 'domain-receives-catch-all',
        caption: 'Catch everything else, once the team turns it on.',
      },
    ],
  },
  {
    key: 'domain-receives-subdomain',
    title: 'Receive on a subdomain',
    steps: [
      { scene: 'domain-receives-subdomain', caption: 'Every address moves to it; sending stays.' },
      { scene: 'domain-receives-subdomain-on', caption: 'Maya, Sam and Shared, on the subdomain.' },
    ],
  },
  {
    key: 'domain-receives-elsewhere',
    title: 'A domain that already gets mail at Google',
    steps: [
      { scene: 'domain-receives-elsewhere', caption: 'Said first, with a subdomain recommended.' },
      {
        scene: 'domain-receives-elsewhere-move',
        caption: 'All of it anyway: what stops, and the undo.',
      },
      {
        scene: 'domain-receives-elsewhere-records',
        caption: 'Replace Google’s record; its copy stays.',
      },
      {
        scene: 'domain-receives-elsewhere-wrong',
        caption: 'Google’s record is still there: delete it.',
      },
      {
        scene: 'domain-receives-elsewhere-on',
        caption: 'Mail comes in; the undo is still on the page.',
      },
    ],
  },
];
