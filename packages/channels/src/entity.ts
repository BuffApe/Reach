import { defineEntity, type InferEntity, markSensitive, p, primaryId } from '@buffcore/db';
import {
  CAPABILITIES,
  DIRECTIONS,
  DOMAIN_STATES,
  EMAIL_SERVICES,
  ENDED_HOWS,
  FORWARD_PROVIDERS,
  LINE_KINDS,
  LINE_STATUSES,
  MESSAGE_STATUSES,
  PURPOSES,
  RECORD_PURPOSES,
  RECORD_TYPES,
  SIGN_AS,
} from './vocabulary.ts';

/** When a line is open: a time zone and, for each weekday (0 is Sunday), its opening and closing. */
export interface Hours {
  timezone: string;
  days: { day: number; open: string; close: string }[];
}

/**
 * A line: one address or number the business talks through, owned by a person (a team, once teams
 * exist). An address belongs to one account, whatever its kind.
 */
export const LineEntity = defineEntity({
  name: 'ChannelsLine',
  tableName: 'channels_line',
  uniques: [{ name: 'channels_line_kind_address_unique', properties: ['kind', 'address'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    kind: p.enum(LINE_KINDS),
    address: p.text(),
    capabilities: p.enum(CAPABILITIES),
    purpose: p.enum(PURPOSES),
    ownerId: p.uuid().nullable(),
    hours: p.json<Hours>().nullable(),
    privateCodes: p.boolean().default(false),
    status: p.enum(LINE_STATUSES).default('active'),
    /** Someone's own address (C-113): only its owner sends from it, or whoever the owner allows. */
    personal: p.boolean().default(false),
    /** A shared address's sender name: the writer's, or the address's own. */
    signAs: p.enum(SIGN_AS).default('person'),
    /** The mailbox forwarded into this address (C-099), shown only to the workspace; null when none is. */
    forwardedFrom: p.text().nullable(),
    /** Whose mailbox that is, as she said it: kept with the address it was tested with. */
    forwardedVia: p.enum(FORWARD_PROVIDERS).nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('ChannelsLine', { address: 'contact', forwardedFrom: 'contact' });

/**
 * One yes to send as someone (C-113): on their own address, the member allowed, who allowed it, from
 * when, until when (null: until it is taken back) and when and how it ended.
 */
export const SendAsEntity = defineEntity({
  name: 'ChannelsSendAs',
  tableName: 'channels_send_as',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    lineId: p.uuid().index(),
    memberId: p.uuid().index(),
    grantedBy: p.uuid(),
    startsAt: p.datetime(),
    endsAt: p.datetime().nullable(),
    endedAt: p.datetime().nullable(),
    endedHow: p.enum(ENDED_HOWS).nullable(),
  },
});

/** One message on a line, sent or received. The other party is `peer`; `personId` is the caller's. */
export const MessageEntity = defineEntity({
  name: 'ChannelsMessage',
  tableName: 'channels_message',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    lineId: p.uuid().index(),
    channel: p.enum(LINE_KINDS),
    direction: p.enum(DIRECTIONS),
    personId: p.uuid().nullable().index(),
    peer: p.text(),
    subject: p.text().default(''),
    body: p.text(),
    status: p.enum(MESSAGE_STATUSES),
    /** The provider's ID of a send; an arrived mail has none, except forwarding's own (C-099: `CAUGHT`). */
    providerId: p.text().nullable().index(),
    openedAt: p.datetime().nullable(),
    /** What the send costs, in cents; a fraction of one for an email. */
    costCents: p.float().default(0),
    /** Who sent it, when that is not the line's owner: a teammate sending as them (C-113). */
    sentBy: p.uuid().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('ChannelsMessage', { peer: 'contact', subject: 'content', body: 'content' });

/**
 * A domain a business sends from. One name belongs to one account; it is ready once all its records
 * are right. `checkedAt` is when it was last looked at, and null before the first check.
 */
export const DomainEntity = defineEntity({
  name: 'ChannelsDomain',
  tableName: 'channels_domain',
  uniques: [{ name: 'channels_domain_name_unique', properties: ['name'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    name: p.text(),
    status: p.enum(DOMAIN_STATES).default('pending'),
    /** The email service whose records it holds (C-097): SES, or Resend or a mail server that give none. */
    service: p.enum(EMAIL_SERVICES).default('smtp'),
    /** When its records were taken again (C-139); null for its first ones, whose hour counts from `createdAt`. */
    recordsAt: p.datetime().nullable(),
    /** Mail to an address nobody made lands in Shared (C-101); off until the team turns it on. */
    catchAll: p.boolean().default(false),
    checkedAt: p.datetime().nullable(),
    lastReadyAt: p.datetime().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

/**
 * One record a domain adds where it is managed, as the email service gave it (C-097): what to paste,
 * and whether it is there yet. `position` is its place in the list. `value` is null when it is her
 * provider's own (a mail server's SPF), which Reach only looks for. Receiving (C-101) adds rows of
 * its own kind: the `receive` record (an MX; its `since` is when it was asked for, from which the
 * hour it may be missing is counted, and `found` is what the last check saw there instead) and the
 * provider's `undo` records. An MX's value is its priority and its host, as `10 inbound-smtp…`.
 */
export const DomainRecordEntity = defineEntity({
  name: 'ChannelsDomainRecord',
  tableName: 'channels_domain_record',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    domainId: p.uuid().index(),
    purpose: p.enum(RECORD_PURPOSES),
    position: p.integer(),
    type: p.enum(RECORD_TYPES),
    name: p.text(),
    value: p.text().nullable(),
    state: p.enum(DOMAIN_STATES).default('pending'),
    since: p.datetime().nullable(),
    found: p.text().nullable(),
    /**
     * Keeping a provider for some inboxes (C-117). The `route` row (an MX-typed row, its `value` the
     * host the provider passes mail to, `since` when the steps were asked for, `found` the test
     * mail's last check: `arrived` or `returned`) holds the provider's family, what she pastes (the
     * pattern or the list), the test mail's address, when it was sent and when she freed the
     * addresses up. A `kept` row is one address that stays at the provider, in `name` (`maya@`).
     */
    family: p.text().nullable(),
    route: p.text().nullable(),
    test: p.text().nullable(),
    sent: p.datetime().nullable(),
    freed: p.datetime().nullable(),
  },
});

export type Line = InferEntity<typeof LineEntity>;
export type Message = InferEntity<typeof MessageEntity>;
export type SendAs = InferEntity<typeof SendAsEntity>;
export type Domain = InferEntity<typeof DomainEntity>;
export type DomainRecord = InferEntity<typeof DomainRecordEntity>;

/** A line as the contract shows it. */
export const toLine = (row: Line) => ({
  id: row.id,
  kind: row.kind,
  address: row.address,
  capabilities: row.capabilities,
  purpose: row.purpose,
  ownerId: row.ownerId ?? null,
  hours: row.hours ?? null,
  privateCodes: row.privateCodes,
  status: row.status,
  personal: row.personal,
  signAs: row.signAs,
  forwardedFrom: row.forwardedFrom ?? null,
  forwardedVia: row.forwardedVia ?? null,
});

/** One yes to send as someone, as the contract shows it. */
export const toGrant = (row: SendAs) => ({
  id: row.id,
  lineId: row.lineId,
  memberId: row.memberId,
  grantedBy: row.grantedBy,
  startsAt: row.startsAt.toISOString(),
  endsAt: row.endsAt?.toISOString() ?? null,
  endedAt: row.endedAt?.toISOString() ?? null,
  endedHow: row.endedHow ?? null,
});

/** A message as the contract shows it. */
export const toMessage = (row: Message) => ({
  id: row.id,
  lineId: row.lineId,
  channel: row.channel,
  direction: row.direction,
  personId: row.personId ?? null,
  peer: row.peer,
  subject: row.subject,
  body: row.body,
  status: row.status,
  providerId: row.providerId ?? null,
  costCents: row.costCents,
  sentBy: row.sentBy ?? null,
  createdAt: row.createdAt.toISOString(),
});
