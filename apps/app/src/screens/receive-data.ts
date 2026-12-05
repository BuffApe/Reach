/**
 * Receiving on her own domain (C-101), read as the card wants it: where it stands, the record and the
 * provider's, and where each address lands. Pure: the routes feed it what `channels` answers.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { listDomains, listLines } from 'channels-extension/contract';
import { splitMx } from 'channels-extension/mail-provider';
import type { ReceiveState } from './DomainReceive.tsx';
import type { RecordRow } from './DomainView.tsx';
import { listOf } from './formats.ts';
import type { ReceiveRoute } from './ReceiveRoutes.tsx';
import { faceOf, firstOf } from './send-as-data.ts';

type Domain = RouteOutput<typeof listDomains>['items'][number];
type Line = RouteOutput<typeof listLines>['items'][number];
type Receiving = NonNullable<Domain['receive']>;

/** The subdomain offered first: short, and what a help desk would be called. */
export const SUBDOMAIN = 'help';

/** An address nobody made, in the catch-all's words. */
export const UNKNOWN_LOCAL = 'jobs';

/**
 * Where receiving stands: not asked for (or asked again before mail came in), warned first, the
 * record shown, not seen yet, wrong, or receiving. The record's state is the server's; whether a check
 * has looked since it was asked for is what tells "shown" from "not seen yet".
 */
export function stateOf(
  receive: Domain['receive'],
  warned: boolean,
  changing: boolean,
): ReceiveState {
  if (!receive || (changing && receive.state !== 'ready')) return warned ? 'elsewhere' : 'off';
  if (receive.state === 'ready') return 'on';
  if (receive.state === 'wrong') return 'wrong';
  return receive.checked ? 'waiting' : 'records';
}

/** A record as the card draws it: an MX's priority apart from its host, which is all Copy takes. */
export function rowOf(record: Receiving['record'], purpose: string): RecordRow {
  const { priority, host } = splitMx(record.value ?? '');
  return {
    id: record.id,
    purpose,
    type: record.type,
    name: record.name,
    value: record.type === 'MX' ? host : (record.value ?? ''),
    ...(record.type === 'MX' && priority !== null ? { priority } : {}),
  };
}

/** A provider's mail records as the undo draws them: the first, and the others when it has several. */
export function undoOf(values: readonly string[]) {
  const [first, ...rest] = values.map((value) => {
    const { priority, host } = splitMx(value);
    return { value: host, priority: priority ?? 0 };
  });
  return { first, more: rest };
}

const localOf = (line: Pick<Line, 'address'>) =>
  line.address.slice(0, line.address.lastIndexOf('@'));

/**
 * Where each address on the domain lands: a member's own to them, by name and face, each teammate's
 * included, and the team's shared ones together to Shared, with the business's mark when it has a
 * name, as the sender list draws them (C-144). They are the lines' names, on whichever host mail
 * comes in at.
 */
export function routesOf(
  lines: readonly Line[],
  domain: string,
  people: readonly { id: string; name: string }[],
  shared: string,
  locale: string,
  business?: string,
): ReceiveRoute[] {
  const here = lines.filter((line) => line.kind === 'email' && line.address.endsWith(`@${domain}`));
  const own = here.flatMap((line) => {
    const who = line.personal ? people.find((p) => p.id === line.ownerId) : undefined;
    return who
      ? [{ addresses: `${localOf(line)}@`, to: firstOf(who.name), face: faceOf(who) }]
      : [];
  });
  const team = here.filter((line) => !line.personal).map((line) => `${localOf(line)}@`);
  const mark = business ? { mark: business } : {};
  return [
    ...own,
    ...(team.length > 0 ? [{ addresses: listOf(team, locale), to: shared, ...mark }] : []),
  ];
}
