import { cursorQuery, page, route, zId } from '@buffcore/contracts';
import { z } from 'zod';
import { CLOSED } from './consent-contract.ts';
import { audienceRow, kind, pendingUndo, person, suggestion, undo } from './person-contract.ts';
import { personTopic } from './topic-contract.ts';
import {
  CHANNELS,
  CONSENT_CHANNELS,
  CONSENT_SOURCES,
  CONSENT_STATES,
  KINDS_OR_NEW,
  ORIGIN_SOURCES,
  ZONE_FROMS,
} from './vocabulary.ts';

export { canSend, consentRow, getConsent, standing } from './consent-contract.ts';
// Her product's events (C-009): the key, the last events, a test, and the signed ingest it sends to.
export {
  createEventSource,
  eventRow,
  eventSource,
  getEvents,
  receiveEvent,
  revokeEventSource,
  sendTestEvent,
} from './event-contract.ts';
// Forgetting one person (C-042): who is forgotten and where it stands, finding them, what Reach holds, asking, keeping.
export {
  privacyFind,
  privacyForget,
  privacyKeep,
  privacyList,
  privacyPerson,
} from './forget-contract.ts';
// Bringing a file's or Stripe's people in (C-008, C-010): the app reads them, shows the review and starts it.
export {
  connectStripe,
  createImport,
  getImport,
  importColumn,
  importView,
  matchColumn,
  startImport,
} from './import-contract.ts';
// What a person is to the business (C-115): saying it, Reach's suggestion, the kind of each in a list.
export { dismissKindSuggestion, getKinds, setKind, suggestKind } from './kind-contract.ts';
// A person, a row of a list, an address, a suggested duplicate and a merge to undo live beside the rest
// of what a person is; the app and other packages import them from here with the rest.
export {
  address,
  audienceRow,
  kind,
  kindSuggestion,
  pendingUndo,
  person,
  personRow,
  suggestion,
  undo,
} from './person-contract.ts';
// An address the team said is not spam (C-112): channels asks before it files a mail in Spam.
export { isNotSpam, markNotSpam } from './spam-contract.ts';
// Her own Stripe account (C-110): where it stands, connecting on Stripe's page, the way back, disconnecting.
export {
  beginStripe,
  getStripe,
  returnStripe,
  stopStripe,
  stripeConnection,
} from './stripe-contract.ts';
// Her topics (C-059): the list, one topic, adding, changing, removing and bringing one back.
export {
  addTopic,
  changeTopic,
  getTopic,
  getTopics,
  personTopic,
  removeTopic,
  restoreTopic,
  topic,
  topicRow,
} from './topic-contract.ts';
// Changing a person's name or time zone (C-067): a flow's update step asks for it by key.
export { updatePerson } from './update-contract.ts';
export { KINDS, KINDS_OR_NEW, type Kind } from './vocabulary.ts';

const ID = z.object({ id: zId });
const tag = z.string().trim().toLowerCase().min(1).max(40);

export const audience = route({
  method: 'GET',
  path: '/v1/ext/contacts/people',
  query: cursorQuery.extend({
    /** Part of a name or an address. */
    q: z.string().trim().min(1).max(200).optional(),
    tag: tag.optional(),
    /** Only people of this kind, or only those nobody has sorted yet (new) (C-115). */
    kind: z.enum(KINDS_OR_NEW).optional(),
    /** Only the people who agreed to this channel and may be sent to on it (C-007). */
    channel: z.enum(CONSENT_CHANNELS).optional(),
    /** Only those who also agreed to this topic (a key from get_topics), by email unless a channel is given (C-059). */
    topic: z.string().trim().min(1).max(64).optional(),
  }),
  response: page(audienceRow).extend({ total: z.number().int().nonnegative() }),
  name: 'audience',
  description:
    'List the people in the workspace, newest first, a page at a time with a cursor, and how many match in all (total). Pass q for part of a name or an address, tag for people with that tag, and kind for one kind of person (customer, investor, partner, supplier, candidate, advisor, press, personal or other) or new for those nobody has sorted yet. Each person says what they are (kind, null while New) and where they stand on email (agreed, not-agreed, stopped or unknown), where that answer came from, and their time zone with where it came from. Pass channel (email or text) to keep only the people who agreed to it and have not stopped: they are the ones a send may go to. Pass topic (a key from get_topics) to keep only those who also agreed to that topic, on email unless a channel is given. Use it to fill a list of people, to count them, or to choose who to send to.',
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const getSummary = route({
  method: 'GET',
  path: '/v1/ext/contacts/summary',
  response: z.object({
    total: z.number().int().nonnegative(),
    tags: z.array(z.string()),
    /** The kinds somebody is, in the picker's order, and new (nobody sorted yet) last. */
    kinds: z.array(z.enum(KINDS_OR_NEW)),
  }),
  name: 'get_summary',
  description:
    'Count the people in the workspace, list every tag in use in alphabetical order, and list the kinds of person somebody is (customer, investor and so on; new last, for people nobody has sorted yet). Use it for the one line above a list of people and for its filters.',
  closedBecause: CLOSED,
});

export const getPerson = route({
  method: 'GET',
  path: '/v1/ext/contacts/people/:id',
  params: ID,
  response: z.object({
    person,
    /** What they said about each of her topics on each channel (C-059): a stop or a no to a channel reads on every topic. */
    topics: z.array(personTopic),
    mergeWith: suggestion.nullable(),
    undo: pendingUndo.nullable(),
  }),
  name: 'get_person',
  description:
    'Read one person: their addresses and tags, where they came from and their time zone, what they said about each channel and, for each of her topics, what they said about it on each channel with where and when. mergeWith is another record that holds one of the same addresses, when there is one; undo is set while their last merge can still be undone, with the name and email of the record that was merged in. A person who was merged into another answers with the one they were merged into. Use it to show one person.',
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const find = route({
  method: 'GET',
  path: '/v1/ext/contacts/find',
  query: z.object({
    id: zId.optional(),
    email: z.string().trim().min(1).max(320).optional(),
    phone: z.string().trim().min(1).max(40).optional(),
  }),
  response: z.object({
    id: zId.nullable(),
    name: z.string().nullable(),
    email: z.string().nullable(),
    phone: z.string().nullable(),
    tags: z.array(z.string()),
    /** What they are to the business (null while New): it only sorts, and changes nothing they agreed to (C-115). */
    kind: kind.nullable(),
    /** Their time zone and where it came from (Q8): the gate holds a send in their quiet hours by it. */
    zone: z.object({ name: z.string(), from: z.enum(ZONE_FROMS) }).nullable(),
    /** The address belongs to someone who was forgotten (C-042): nobody is there, and nothing of theirs is kept or sent. */
    forgotten: z.boolean(),
    held: z.boolean().optional(),
  }),
  name: 'find',
  description:
    "Find a person by id, by email address or by phone number, and answer their name, primary email and phone, tags, what they are to the business (kind, null while New), and their time zone with where it came from (their file or event, their phone area code, or the business's own); every field is empty when nobody matches, and a merged person answers as the one they were merged into. Use it to put a name beside an address, or to know where a person is.",
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const upsert = route({
  method: 'POST',
  path: '/v1/ext/contacts/people',
  body: z.object({
    name: z.string().trim().max(200).optional(),
    email: z.string().trim().max(320).pipe(z.email()).optional(),
    phone: z.string().trim().min(1).max(40).optional(),
    tags: z.array(tag).max(50).default([]),
    /** What they are, when a file says so: it fills a person who has none and never replaces a member's choice (C-115). */
    kind: kind.optional(),
    origin: z
      .object({
        source: z.enum(ORIGIN_SOURCES),
        detail: z.string().trim().max(200).default(''),
        at: z.iso.datetime().optional(),
      })
      .default({ source: 'signup', detail: '' }),
    /** The person's own time zone, from a spreadsheet column or a product event. */
    zone: z.string().trim().min(1).max(64).optional(),
  }),
  response: z.object({ person, created: z.boolean() }),
  name: 'upsert',
  action: { risk: 'low' },
  description:
    'Add a person by email address or phone number, or add what is new to the person who already has one of them: their name if they had none, the other address, the tags, a better time zone, and what they are (kind) when they had none. Someone who comes from Stripe or from your own product is a customer unless the call says otherwise; anyone else starts as New. At least an email or a phone is needed. Answers the person and whether they were created. Use it when someone signs up or is imported.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const addTag = route({
  method: 'POST',
  path: '/v1/ext/contacts/people/:id/tags',
  params: ID,
  body: z.object({ tag }),
  response: z.object({ person }),
  name: 'add_tag',
  action: { risk: 'low' },
  description:
    'Put a tag on a person, such as "beta user"; the same tag twice adds nothing. Tags are lower case. Use it to group people.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const removeTag = route({
  method: 'DELETE',
  path: '/v1/ext/contacts/people/:id/tags/:tag',
  params: z.object({ id: zId, tag }),
  response: z.object({ person }),
  name: 'remove_tag',
  action: { risk: 'low' },
  description: 'Take a tag off a person; a tag they do not have changes nothing.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const listDuplicates = route({
  method: 'GET',
  path: '/v1/ext/contacts/duplicates',
  response: z.object({
    items: z.array(
      z.object({
        first: suggestion,
        second: suggestion,
        /** The channel of the address they share (email first when both). */
        by: z.enum(CHANNELS),
      }),
    ),
  }),
  name: 'list_duplicates',
  description:
    'List pairs of people who may be the same person: two records that hold the same email address or phone number, written however it was. At most one hundred pairs. Use it to find who to merge.',
  audit: 'sensitive-read',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const merge = route({
  method: 'POST',
  path: '/v1/ext/contacts/people/:id/merge',
  params: ID,
  body: z.object({ otherId: zId }),
  response: z.object({ person, merge: undo }),
  name: 'merge',
  action: { risk: 'low' },
  description:
    "Merge the person in the path with another record of the same person: the other one's addresses and tags join the first, both histories are kept, and the first one's primary addresses stay the ones updates go to. It can be undone for ten minutes. Answers the kept person and the merge to undo. Use it when two records are one person.",
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const undoMerge = route({
  method: 'POST',
  path: '/v1/ext/contacts/merges/:id/undo',
  params: ID,
  body: z.object({}),
  response: z.object({ person }),
  name: 'undo_merge',
  action: { risk: 'low' },
  description:
    'Undo a merge made in the last ten minutes: the two people are separate again, each with their own addresses and tags. Refused once the time has passed, when it was already undone, or after the kept person was merged into someone else. Answers the kept person.',
  carries: ['contact'],
  closedBecause: CLOSED,
});

export const recordConsent = route({
  method: 'POST',
  path: '/v1/ext/contacts/people/:id/consent',
  params: ID,
  body: z.object({
    channel: z.enum(CONSENT_CHANNELS),
    state: z.enum(CONSENT_STATES),
    source: z.enum(CONSENT_SOURCES),
    /** The file or the message that said it. */
    evidence: z.string().trim().max(200).default(''),
    /** One of her topics' keys, when the answer is about a topic and not the channel itself (C-059). */
    topic: z.string().trim().min(1).max(64).optional(),
  }),
  response: z.object({ person }),
  name: 'record_consent',
  action: { risk: 'low' },
  description:
    'Write down what a person said about a channel: agreed, not-agreed or stopped, where it came from (an import file, a sign-up, a reply or the owner) and the file or message that said it. Give a topic (a key from get_topics) to write what they said about that topic on the channel: only agreed or not-agreed, because a stop is from everything. A yes to a topic only counts while they stand agreed to the channel. A change is a new entry; the same answer again changes nothing. A stop counts on every channel and every topic, whichever one it was said on, takes effect at once, and cannot be undone by a later agreement, which is refused with a conflict. Answers the person.',
  carries: ['contact'],
  closedBecause: CLOSED,
});
