/**
 * "Receive mail here" (C-101): the domain slice's receiving part mapped onto the view's props. Only
 * the email service that receives (SES in our cloud) offers it; a self-hosted mail server keeps its
 * own mail. Where each address lands comes from the host and every line, each teammate's own too.
 */
import type { ReceiveProps } from '../apps/app/src/screens/DomainReceive.tsx';
import { listOf } from '../apps/app/src/screens/formats.ts';
import type { ReceiveRoute } from '../apps/app/src/screens/ReceiveRoutes.tsx';
import type { SenderRow } from '../apps/app/src/screens/SenderNames.tsx';
import {
  mailToday,
  receiveHost,
  receiveRecord,
  SUBDOMAIN,
  UNKNOWN_LOCAL,
  wrongFound,
} from './data/domain-receive.ts';
import { recordsFor } from './data/domain-records.ts';
import { workspace } from './data/maya.ts';
import { domain as sample } from './data/people.ts';
import { replaces } from './receive-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { firstOf, hueOfMember, ownedLines } from './sendas-lines.ts';
import { splitProps } from './split-screen.ts';
import type { Page } from './store.ts';

/**
 * Each owned line's address and where it lands: a member's own to them, by name and face, and the
 * team's shared ones together to Shared, with the workspace's mark (C-144). The addresses are on
 * the host mail comes in at.
 */
export function routesOf(page: Page, shared: string, locale = 'en-US'): ReceiveRoute[] {
  const lines = ownedLines({ ...page, domain: { ...page.domain, status: 'ready' } });
  const own: ReceiveRoute[] = lines.flatMap((x) =>
    x.owner.kind === 'member'
      ? [
          {
            addresses: `${x.line.local}@`,
            to: firstOf(x.owner.member),
            face: { name: x.owner.member.name, hue: hueOfMember(x.owner.member) },
          },
        ]
      : [],
  );
  const team = lines.filter((x) => x.owner.kind === 'team').map((x) => `${x.line.local}@`);
  return [
    ...own,
    ...(team.length ? [{ addresses: listOf(team, locale), to: shared, mark: workspace.name }] : []),
  ];
}

/**
 * The same lines as an inbox shows each (C-139): a member's own with their name and face, the
 * team's shared ones with the business's name and its mark. So the sender list and the routes
 * always name the same addresses.
 */
export function sendersOf(page: Page, domain: string, business: string): SenderRow[] {
  const lines = ownedLines({ ...page, domain: { ...page.domain, status: 'ready' } });
  return lines.map((x) => {
    const address = `${x.line.local}@${domain}`;
    return x.owner.kind === 'member'
      ? { address, name: x.owner.member.name, hue: hueOfMember(x.owner.member) }
      : { address, name: business, shared: true };
  });
}

export function receiveProps(
  page: Page,
  t: Common['t'],
  dispatch: Dispatch,
  locale = 'en-US',
): ReceiveProps | undefined {
  const d = page.domain;
  if (d.service !== 'ses') return undefined;
  const r = d.receive;
  const domain = d.name.trim() || sample.name;
  const host = receiveHost(domain, r.way, r.sub);
  const record = receiveRecord(host);
  const today = mailToday(domain);
  const owner = page.team.members.find((m) => m.role === 'owner');
  const first = (owner ? firstOf(owner) : 'maya').toLowerCase();
  return {
    state: r.status,
    way: r.way,
    domain,
    host,
    example: `${first}@${receiveHost(domain, 'subdomain', r.sub || SUBDOMAIN)}`,
    sub: r.sub,
    record: {
      id: record.id,
      purpose: t('app.domain.purpose.receive'),
      type: record.type,
      name: record.name,
      value: record.value,
      priority: record.priority,
    },
    n: recordsFor(d.service).length + 1,
    // Moving from a provider, its own record is what is still in the way; else the old one.
    found:
      r.status !== 'wrong' ? undefined : replaces(r, domain) && today ? today.value : wrongFound,
    today,
    routes: routesOf(page, t('app.domain.receive.to.shared'), locale),
    catchAll: r.catchAll,
    unknown: `${UNKNOWN_LOCAL}@${host}`,
    onWay: (way) => dispatch({ type: 'domain-receive-way', way }),
    onSub: (sub) => dispatch({ type: 'domain-receive-sub', sub }),
    onStart: () => dispatch({ type: 'domain-receive-start' }),
    onConfirm: () => dispatch({ type: 'domain-receive-confirm' }),
    onChange: () => dispatch({ type: 'domain-receive-change' }),
    onCatchAll: (on) => dispatch({ type: 'domain-receive-catch-all', on }),
    split: splitProps(page, dispatch, domain),
  };
}
