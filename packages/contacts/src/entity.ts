import { defineEntity, type InferEntity, markSensitive, p, primaryId } from '@buffcore/db';
import {
  CHANNELS,
  CONSENT_CHANNELS,
  CONSENT_SOURCES,
  CONSENT_STATES,
  type ConsentChannel,
  EVENT_ORIGINS,
  EVENT_SOURCE_STATUSES,
  type EventSays,
  IMPORT_ANSWERS,
  IMPORT_PROBLEMS,
  IMPORT_STATUSES,
  KINDS,
  ORIGIN_SOURCES,
  ZONE_FROMS,
} from './vocabulary.ts';

/**
 * A person the business talks to: one for each person, whatever addresses they have. `mergedIntoId`
 * is set on a record that was merged into another; it stays, as that person's history, and the one
 * it was merged into answers for it. The zone is where they are, and `zoneFrom` where we got it (Q8).
 */
export const ContactEntity = defineEntity({
  name: 'ContactsContact',
  tableName: 'contacts_contact',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    fullName: p.text().default(''),
    originSource: p.enum(ORIGIN_SOURCES),
    /** The file, the app or the page they came from: data, never a sentence. */
    originDetail: p.text().default(''),
    originAt: p.datetime(),
    zone: p.text(),
    zoneFrom: p.enum(ZONE_FROMS),
    /** What they are to the business (C-115); none is New, until a member picks one. */
    kind: p.enum(KINDS).nullable(),
    /**
     * What Reach thinks they are, and why in its own words (C-115). It waits on a member while `kind`
     * is none and never sets it; it stays after a pick, so undoing the pick brings it back.
     */
    suggestedKind: p.enum(KINDS).nullable(),
    suggestedWhy: p.text().default(''),
    suggestedAt: p.datetime().nullable(),
    mergedIntoId: p.uuid().nullable().index(),
    /** When the team asked to forget them (C-042): out of People and every send from then until the forget runs or is kept. */
    forgetAt: p.datetime().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('ContactsContact', { fullName: 'contact', suggestedWhy: 'contact' });

/**
 * An email address or a phone number of a person. `addressText` is what to show; `normalAddress`
 * is what two addresses are compared by, so the duplicate finder sees the same one written two ways.
 * Several people may hold the same one: that is a duplicate. A person holds it once, and has one
 * primary address of each channel, the one updates go to.
 */
export const AddressEntity = defineEntity({
  name: 'ContactsAddress',
  tableName: 'contacts_address',
  uniques: [
    {
      name: 'contacts_address_contact_id_channel_normal_address_unique',
      properties: ['contactId', 'channel', 'normalAddress'],
    },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    contactId: p.uuid().index(),
    channel: p.enum(CHANNELS),
    addressText: p.text(),
    normalAddress: p.text().index(),
    isPrimary: p.boolean().default(false),
    /** The team said mail from this address is not spam (C-112): the provider's verdict no longer counts. */
    notSpam: p.boolean().default(false),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('ContactsAddress', { addressText: 'contact', normalAddress: 'contact' });

/** A tag on a person ("beta user"): lower case, once for each person. */
export const TagEntity = defineEntity({
  name: 'ContactsTag',
  tableName: 'contacts_tag',
  uniques: [{ name: 'contacts_tag_contact_id_tag_unique', properties: ['contactId', 'tag'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    contactId: p.uuid().index(),
    tag: p.text().index(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

/**
 * One merge of two people: the kept one and the one merged into it, when, and until when it can be
 * undone. `moved` is what the merge changed on the kept person (`MergeMoved`), so undoing puts it back.
 */
export const MergeEntity = defineEntity({
  name: 'ContactsMerge',
  tableName: 'contacts_merge',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    keptId: p.uuid().index(),
    mergedId: p.uuid().index(),
    mergedAt: p.datetime(),
    undoUntil: p.datetime(),
    undoneAt: p.datetime().nullable(),
    moved: p.json(),
  },
});
markSensitive('ContactsMerge', { moved: 'contact' });

/**
 * One answer a person gave about one channel (C-007), or about one topic on a channel (C-059):
 * agreed, said no, or asked us to stop; where it came from and when. `topic` is empty for the
 * channel's own answer and a topic's key for a topic's. History is append-only: a change is a new
 * row, never an edit, and the latest row for a person, channel and topic is what stands. No row at
 * all means they have not answered.
 */
export const ConsentEntity = defineEntity({
  name: 'ContactsConsent',
  tableName: 'contacts_consent',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    contactId: p.uuid().index(),
    channel: p.enum(CONSENT_CHANNELS),
    /** The topic's key (`TopicEntity.slug`), or none for the channel's own answer. */
    topic: p.text().nullable().index(),
    state: p.enum(CONSENT_STATES),
    source: p.enum(CONSENT_SOURCES),
    /** The file or the message that said it: data, never a sentence. */
    evidence: p.text().default(''),
    /** When they said it; `createdAt` is when we wrote it down. */
    at: p.datetime(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});
markSensitive('ContactsConsent', { evidence: 'contact' });

/**
 * A topic her people can agree to hear about (C-059). The three starters are not stored until she
 * renames or describes one; a topic she adds is a row from the start. `slug` is what a consent row
 * names it by: a starter's own word, or an ID for one she added. An empty name or line means the
 * starter's own words. A removed topic keeps its row (so removing can be undone, and its history
 * stays) and is no longer one of hers.
 */
export const TopicEntity = defineEntity({
  name: 'ContactsTopic',
  tableName: 'contacts_topic',
  uniques: [{ name: 'contacts_topic_account_id_slug_unique', properties: ['accountId', 'slug'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    slug: p.text(),
    /** Her words for it; empty on a starter she has not renamed. */
    name: p.text().default(''),
    /** The one line her people read about it; empty when she has none (a starter then has its own). */
    about: p.text().default(''),
    /** One of the three it started with: it is never removed. */
    starter: p.boolean().default(false),
    removedAt: p.datetime().nullable(),
    createdAt: p.datetime().onCreate(() => new Date()),
  },
});

/**
 * A file being brought in (C-008): which file, what each of its columns means, what she answered
 * about the people who left consent blank, and how it ended. C-009 and C-010 reuse it for Stripe and
 * events. `agreed` and `waiting` are how many of the people it brought stand at yes and at "not yet"
 * on email once it ran.
 */
export const ImportJobEntity = defineEntity({
  name: 'ContactsImportJob',
  tableName: 'contacts_import_job',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    source: p.enum(ORIGIN_SOURCES),
    fileName: p.text().default(''),
    /** The columns' names, and what each means, in the file's order. */
    headers: p.json(),
    mapping: p.json(),
    tag: p.text().default(''),
    status: p.enum(IMPORT_STATUSES),
    answer: p.enum(IMPORT_ANSWERS).nullable(),
    /** Where they signed up, in her words: the evidence when she says yes for those who didn't answer. */
    whereNote: p.text().default(''),
    agreed: p.integer().default(0),
    waiting: p.integer().default(0),
    createdAt: p.datetime().onCreate(() => new Date()),
    doneAt: p.datetime().nullable(),
  },
});

/** One row of a file as it was read, the person it became, and why it could not be used. */
export const ImportRowEntity = defineEntity({
  name: 'ContactsImportRow',
  tableName: 'contacts_import_row',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    jobId: p.uuid().index(),
    rowNumber: p.integer(),
    cells: p.json(),
    contactId: p.uuid().nullable(),
    problem: p.enum(IMPORT_PROBLEMS).nullable(),
  },
});
markSensitive('ContactsImportRow', { cells: 'contact' });

/**
 * Her product (C-009): the key it sends events with. Only the key's hash is kept, and `keyHint` is
 * its last characters, to tell it from another. A revoked key is refused at once.
 */
export const EventSourceEntity = defineEntity({
  name: 'ContactsEventSource',
  tableName: 'contacts_event_source',
  uniques: [{ name: 'contacts_event_source_key_hash_unique', properties: ['keyHash'] }],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    name: p.text(),
    keyHash: p.text(),
    keyHint: p.text(),
    status: p.enum(EVENT_SOURCE_STATUSES),
    createdAt: p.datetime().onCreate(() => new Date()),
    /** The member who made it (C-137); none for a key made before. */
    createdBy: p.uuid().nullable(),
  },
});

/**
 * One event her product sent: its name, the person it was about (none for a test), what it said about
 * consent (as sent: `said` is null when it said nothing) and its properties, which are names and
 * short words, numbers and yes or no, never free text. Since C-136 an event may also come from Stripe
 * (`sourceId` is then her connection's) or her waitlist (the waitlist's): `origin` says which, and `ref`
 * is what makes it one from that source, so the same payment read twice through one connection is kept
 * once. A new connection reads only what happens after it is made.
 */
export const EventEntity = defineEntity({
  name: 'ContactsEvent',
  tableName: 'contacts_event',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    sourceId: p.uuid().index(),
    name: p.text(),
    contactId: p.uuid().nullable().index(),
    said: p.json<EventSaid>().nullable(),
    props: p.json<Record<string, string | number | boolean>>(),
    test: p.boolean().default(false),
    at: p.datetime(),
    createdAt: p.datetime().onCreate(() => new Date()),
    origin: p.enum(EVENT_ORIGINS).default('product'),
    /** What makes it one (C-136): a payment's invoice or PaymentIntent, a Stripe event's ID; none from her product. */
    ref: p.text().nullable(),
  },
});

/** What an event said about each channel; a channel it did not name is not here. */
export type EventSaid = Partial<Record<ConsentChannel, EventSays>>;

/** What a merge changed on the kept person, so that undoing it puts every bit back. */
export interface MergeMoved {
  /** Addresses that moved over, each with whether it was its person's primary before. */
  addresses: { id: string; primary: boolean }[];
  /** Tags that were added to the kept person (the merged person keeps its own). */
  tagIds: string[];
  /**
   * The kept person's own name, time zone and kind before the merge (a merge made before kinds has
   * none written, which reads as New).
   */
  kept: {
    fullName: string;
    zone: string;
    zoneFrom: (typeof ZONE_FROMS)[number];
    kind?: (typeof KINDS)[number] | null;
  };
}

export type Contact = InferEntity<typeof ContactEntity>;
export type Address = InferEntity<typeof AddressEntity>;
export type Tag = InferEntity<typeof TagEntity>;
export type Merge = InferEntity<typeof MergeEntity>;
export type Consent = InferEntity<typeof ConsentEntity>;
export type Topic = InferEntity<typeof TopicEntity>;
export type ImportJob = InferEntity<typeof ImportJobEntity>;
export type ImportRow = InferEntity<typeof ImportRowEntity>;
export type EventSource = InferEntity<typeof EventSourceEntity>;
export type ContactEvent = InferEntity<typeof EventEntity>;
