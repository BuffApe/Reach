import { zId } from '@buffcore/contracts';
import { z } from 'zod';
import { consentRow, standing } from './consent-contract.ts';
import {
  CHANNELS,
  CONSENT_SOURCES,
  KIND_WHY_MAX,
  KINDS,
  ORIGIN_SOURCES,
  ZONE_FROMS,
} from './vocabulary.ts';

/** What a person is to the business (C-115); a person with none is New. */
export const kind = z.enum(KINDS);

/** What Reach thinks a person is, waiting on a member (C-115): its kind, why in its own words, and when. */
export const kindSuggestion = z.object({
  kind,
  why: z.string().max(KIND_WHY_MAX),
  at: z.iso.datetime(),
});

/** A person as a list shows them: their primary email (none when they have only a phone), their tags, their kind (none is New) and where they stand on email. */
export const personRow = z.object({
  id: zId,
  name: z.string(),
  email: z.string().nullable(),
  tags: z.array(z.string()),
  kind: kind.nullable(),
  consent: standing,
});

/**
 * A person as an audience lists them (C-013): the list row, with their time zone and where it came from (Q8),
 * and where their yes to email came from, so an update can say where each zone and each yes came from.
 */
export const audienceRow = personRow.extend({
  zone: z.object({ name: z.string(), from: z.enum(ZONE_FROMS) }),
  heard: z
    .object({
      source: z.enum(CONSENT_SOURCES),
      evidence: z.string().nullable(),
      at: z.iso.datetime(),
    })
    .nullable(),
});

export const address = z.object({
  id: zId,
  channel: z.enum(CHANNELS),
  value: z.string(),
  /** The one updates go to, for its channel. */
  primary: z.boolean(),
});

/** One person: their addresses and tags, where they came from, and their time zone with where it came from (Q8). */
export const person = z.object({
  id: zId,
  name: z.string(),
  addresses: z.array(address),
  tags: z.array(z.string()),
  /** What they are to the business; none is New (C-115). */
  kind: kind.nullable(),
  /** What Reach suggests while they are New: it waits on a member and never sets the kind. */
  suggestion: kindSuggestion.nullable(),
  origin: z.object({
    source: z.enum(ORIGIN_SOURCES),
    detail: z.string(),
    at: z.iso.datetime(),
  }),
  zone: z.object({ name: z.string(), from: z.enum(ZONE_FROMS) }),
  /** What they said about each channel (C-007), email first. */
  consent: z.array(consentRow),
  createdAt: z.iso.datetime(),
});

/** Another record that may be the same person, with the address to name it by. */
export const suggestion = z.object({
  id: zId,
  name: z.string(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
});

/** A merge that can still be undone, and until when. */
export const undo = z.object({ mergeId: zId, until: z.iso.datetime() });

/** The last merge into a person that can still be undone, with the record that was merged in (its name and the email it had). */
export const pendingUndo = undo.extend({
  other: z.object({ name: z.string(), email: z.string().nullable() }),
});
