import { uuidv7 } from '@buffcore/db';
import { insertEvents } from '@buffcore/modules/events';
import { type Ctx, flushOrConflict } from '@buffcore/server';
import type { z } from 'zod';
import { NOTHING, standingsOf } from './consent.ts';
import { type ContactEvent, EventEntity, type EventSaid } from './entity.ts';
import type { receiveEvent as receive } from './event-contract.ts';
import { onEventTaken } from './event-hook.ts';
import { activeSource, sourceOfKey, viewOfSource } from './event-source.ts';
import { type Brought, writeAnswer, writeStarters } from './import-consent.ts';
import { resolveOrNull, upsertPerson } from './people.ts';
import { type Caller, refuse } from './roles.ts';
import { suggestionsOf } from './views.ts';
import {
  AGAIN,
  type ConsentChannel,
  EVENT_RECEIVED,
  EVENTS_SHOWN,
  type EventSays,
  TEST_EVENT,
} from './vocabulary.ts';
import { businessZone } from './zone.ts';

/** What an event said about consent as sent, or null when it said nothing: never a guess. */
const saidOf = (consent: EventSaid | undefined): EventSaid | null =>
  consent && (consent.email || consent.text) ? consent : null;

/**
 * Write what an event said, a channel at a time, a stop first: a stop counts on every channel and
 * nothing after it can undo it. Each answer names the event as its source, and follows the same rules
 * as an import's: it fills in a person who has not answered or makes a yes a no, and never turns a
 * recorded answer into a yes. "Unknown" says nothing, so it writes nothing.
 */
async function writeSaid(
  ctx: Ctx,
  accountId: string,
  contactId: string,
  said: EventSaid,
  event: { name: string; at: Date },
) {
  let held = (await standingsOf(ctx, accountId, [contactId])).get(contactId);
  const answers = (Object.entries(said) as [ConsentChannel, EventSays][])
    .flatMap(([channel, state]) => (state === 'unknown' ? [] : [{ channel, state }]))
    .sort((a, b) => Number(b.state === 'stopped') - Number(a.state === 'stopped'));
  for (const { channel, state } of answers) {
    const brought: Brought = { state, source: 'event', evidence: event.name, at: event.at };
    const rows = writeAnswer(ctx, accountId, contactId, held, brought, channel);
    for (const row of rows) held = { ...(held ?? NOTHING), [row.channel]: row };
    // Her product's yes to email counts for the newsletter and product updates, like a file's.
    await writeStarters(ctx, accountId, contactId, rows, brought);
  }
}

/**
 * An event from her product, by its key. The person it is about is added or matched through the
 * same path as every other way in; what it said about consent is written with the event as its
 * source; and BuffCore's events carry it onward for `flows`. It all commits together or not at all.
 * Nothing is ever a yes by default.
 */
export async function takeEvent(ctx: Ctx, body: z.infer<typeof receive.body>) {
  const source = await sourceOfKey(ctx, body.key);
  const { accountId } = source;
  const now = new Date();
  // An event happened already: a time to come is now.
  const at = body.at && new Date(body.at) < now ? new Date(body.at) : now;
  const said = saidOf(body.consent);
  return ctx.em.transactional(async (em) => {
    const inner = { ...ctx, em };
    const { person, created } = await upsertPerson(
      inner,
      { accountId, userId: '', role: 'owner' },
      {
        ...body.person,
        tags: [],
        origin: { source: 'events', detail: source.name, at: at.toISOString() },
      },
    );
    // An event that says nothing about consent keeps the person and writes no answer: they have
    // "not yet" answered, and a person who has not answered is never emailed.
    if (said) await writeSaid(inner, accountId, person.id, said, { name: body.name, at });
    const row = em.create(EventEntity, {
      accountId,
      sourceId: source.id,
      name: body.name,
      contactId: person.id,
      said,
      props: body.properties,
      test: false,
      at,
      createdAt: now,
    });
    await flushOrConflict(em, AGAIN);
    // On to whoever listens (`flows`), in this same write.
    const { rejected } = await insertEvents(inner, [
      {
        id: uuidv7(),
        name: EVENT_RECEIVED,
        at,
        props: {
          event: row.id,
          source: source.id,
          created,
          stopped: Object.values(said ?? {}).includes('stopped'),
        },
        subject: { type: 'contact', id: person.id },
        accountId,
        surface: 'api',
        appVersion: ctx.app.env.APE_RELEASE,
        platform: 'api',
        locale: ctx.locale,
      },
    ]);
    if (rejected) throw new Error(`Event "${EVENT_RECEIVED}" does not match its declaration`);
    // The name and what it carried go to whoever answers `contacts.event_taken`, in this same write.
    await onEventTaken.call(ctx.app, inner, {
      accountId,
      name: body.name,
      personId: person.id,
      created,
      eventId: row.id,
      at,
      properties: body.properties,
      origin: 'product',
    });
    return { id: row.id, personId: person.id, created };
  });
}

/** Only a real sign-up on the active key connects a welcome series. */
export async function receivedSignUps(ctx: Ctx, accountId: string) {
  const source = await activeSource(ctx, accountId);
  if (!source) return false;
  return Boolean(
    await ctx.em.findOne(
      EventEntity,
      {
        accountId,
        sourceId: source.id,
        name: 'signed_up',
        test: false,
      },
      { fields: ['id'] },
    ),
  );
}

export async function eventFactsOf(
  ctx: Ctx,
  accountId: string,
  name: string,
  ids?: string[],
  since?: string,
) {
  if (!ids) {
    const source = await activeSource(ctx, accountId);
    const found =
      source &&
      (await ctx.em.findOne(
        EventEntity,
        { accountId, sourceId: source.id, name, test: false },
        { fields: ['id'] },
      ));
    return { connected: Boolean(found), people: [] };
  }
  const rows = await ctx.em.find(
    EventEntity,
    {
      accountId,
      name,
      test: false,
      contactId: { $in: ids },
      // Since a run started (C-138): received after, so the event that started it never stops it.
      ...(since ? { createdAt: { $gt: new Date(since) } } : {}),
    },
    { fields: ['contactId'] },
  );
  return { connected: false, people: [...new Set(rows.flatMap((row) => row.contactId ?? []))] };
}

/** Who an event was about, as the screen says it: a name, or the address they are known by. */
interface Who {
  who: string | null;
  email: string | null;
}
const NOBODY: Who = { who: null, email: null };

/** An event as the screen lists it, with what it carried (C-135). */
const rowOf = (row: ContactEvent, who: Who) => ({
  id: row.id,
  name: row.name,
  ...who,
  said: row.said ?? null,
  properties: row.props,
  test: row.test,
  at: row.at.toISOString(),
  origin: row.origin,
});

/** Who each event was about: their name, or the address they are known by. A merged person is the one they became. */
async function whoOf(ctx: Ctx, accountId: string, rows: readonly ContactEvent[]) {
  const names = new Map<string, Who>();
  for (const id of new Set(rows.flatMap((row) => row.contactId ?? []))) {
    const contact = await resolveOrNull(ctx, accountId, id);
    const [known] = contact ? await suggestionsOf(ctx, [contact]) : [];
    names.set(id, {
      who: known?.name || known?.email || known?.phone || null,
      email: known?.email || null,
    });
  }
  return (row: ContactEvent) => (row.contactId ? (names.get(row.contactId) ?? NOBODY) : NOBODY);
}

/**
 * Her key and the last events (ten, or up to fifty), newest first. Without a key, her product's are not
 * shown, and only Stripe's and her waitlist's are (C-136).
 */
export async function readEvents(ctx: Ctx, caller: Caller, limit = EVENTS_SHOWN) {
  const source = await activeSource(ctx, caller.accountId);
  const zone = businessZone(ctx);
  const rows = await ctx.em.find(
    EventEntity,
    { accountId: caller.accountId, ...(source ? {} : { origin: { $ne: 'product' as const } }) },
    { orderBy: { at: 'desc', id: 'desc' }, limit },
  );
  const who = await whoOf(ctx, caller.accountId, rows);
  return {
    source: source ? viewOfSource(source) : null,
    events: rows.map((row) => rowOf(row, who(row))),
    zone,
  };
}

/**
 * A test event on her key, so she sees one arrive. It is about nobody: it adds no person, writes no
 * answer for anyone and starts nothing; the list shows it as a test, with the answer it carried.
 */
export async function sendTest(ctx: Ctx, caller: Caller) {
  const source = await activeSource(ctx, caller.accountId);
  if (!source) throw refuse(409, 'contacts.errors.noKey');
  const now = new Date();
  const row = ctx.em.create(EventEntity, {
    accountId: caller.accountId,
    sourceId: source.id,
    name: TEST_EVENT,
    contactId: null,
    said: { email: 'agreed' },
    props: {},
    test: true,
    at: now,
    createdAt: now,
  });
  await flushOrConflict(ctx.em, AGAIN);
  return { event: rowOf(row, NOBODY) };
}
