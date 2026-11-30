import {
  type AccountDeletion,
  type AccountPeople,
  onDeleteAccount,
  onExportAccount,
} from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import {
  AddressEntity,
  ConsentEntity,
  ContactEntity,
  EventEntity,
  EventSourceEntity,
  ImportJobEntity,
  ImportRowEntity,
  MergeEntity,
  TagEntity,
  TopicEntity,
} from './entity.ts';
import { ForgetEntity, KeptEntity } from './forget-entity.ts';
import { PreferenceTokenEntity } from './link-entity.ts';
import { StripeConnectionEntity } from './stripe-entity.ts';

/** The account's data export holds its people, their addresses and tags, every merge and every consent answer. */
export async function exportContacts(ctx: Ctx, { accountId }: AccountPeople) {
  const [
    contacts,
    addresses,
    tags,
    merges,
    answers,
    topics,
    imports,
    importRows,
    sources,
    events,
    links,
    stripe,
    forgets,
  ] = await Promise.all([
    ctx.em.find(ContactEntity, { accountId }),
    ctx.em.find(AddressEntity, { accountId }),
    ctx.em.find(TagEntity, { accountId }),
    ctx.em.find(MergeEntity, { accountId }),
    ctx.em.find(ConsentEntity, { accountId }, { orderBy: { at: 'asc', id: 'asc' } }),
    ctx.em.find(TopicEntity, { accountId }, { orderBy: { createdAt: 'asc', id: 'asc' } }),
    ctx.em.find(ImportJobEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(ImportRowEntity, { accountId }, { orderBy: { jobId: 'asc', rowNumber: 'asc' } }),
    ctx.em.find(EventSourceEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(EventEntity, { accountId }, { orderBy: { at: 'asc', id: 'asc' } }),
    ctx.em.find(PreferenceTokenEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(StripeConnectionEntity, { accountId }, { orderBy: { id: 'asc' } }),
    ctx.em.find(ForgetEntity, { accountId }, { orderBy: { askedAt: 'asc', id: 'asc' } }),
  ]);
  return {
    json: {
      'contacts/people.json': contacts.map((row) => ({
        id: row.id,
        name: row.fullName,
        origin: {
          source: row.originSource,
          detail: row.originDetail,
          at: row.originAt.toISOString(),
        },
        zone: { name: row.zone, from: row.zoneFrom },
        kind: row.kind,
        suggestion: row.suggestedKind
          ? {
              kind: row.suggestedKind,
              why: row.suggestedWhy,
              at: row.suggestedAt?.toISOString() ?? null,
            }
          : null,
        mergedIntoId: row.mergedIntoId ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
      'contacts/addresses.json': addresses.map((row) => ({
        id: row.id,
        personId: row.contactId,
        channel: row.channel,
        value: row.addressText,
        primary: row.isPrimary,
        notSpam: row.notSpam,
      })),
      'contacts/tags.json': tags.map((row) => ({
        personId: row.contactId,
        tag: row.tag,
      })),
      'contacts/merges.json': merges.map((row) => ({
        id: row.id,
        keptId: row.keptId,
        mergedId: row.mergedId,
        at: row.mergedAt.toISOString(),
        undoneAt: row.undoneAt?.toISOString() ?? null,
      })),
      // The whole history, every answer and stop as it was written down, oldest first. `topic` is
      // the topic an answer is about, empty for the channel's own.
      'contacts/consent.json': answers.map((row) => ({
        id: row.id,
        personId: row.contactId,
        channel: row.channel,
        topic: row.topic ?? null,
        state: row.state,
        source: row.source,
        evidence: row.evidence,
        at: row.at.toISOString(),
      })),
      // The topics she added and the words she gave any of them, removed ones too.
      'contacts/topics.json': topics.map((row) => ({
        id: row.id,
        key: row.slug,
        name: row.name,
        about: row.about,
        starter: row.starter,
        removedAt: row.removedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
      // The files she brought people in from: what each was, and every row as it was read.
      'contacts/imports.json': imports.map((row) => ({
        id: row.id,
        source: row.source,
        file: row.fileName,
        headers: row.headers,
        mapping: row.mapping,
        tag: row.tag,
        status: row.status,
        answer: row.answer,
        where: row.whereNote,
        createdAt: row.createdAt.toISOString(),
        doneAt: row.doneAt?.toISOString() ?? null,
      })),
      'contacts/import-rows.json': importRows.map((row) => ({
        jobId: row.jobId,
        row: row.rowNumber,
        cells: row.cells,
        personId: row.contactId ?? null,
        problem: row.problem ?? null,
      })),
      // The keys her product sends events with (never the key: only its end) and every event it sent.
      'contacts/event-sources.json': sources.map((row) => ({
        id: row.id,
        name: row.name,
        hint: row.keyHint,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
      })),
      'contacts/events.json': events.map((row) => ({
        id: row.id,
        sourceId: row.sourceId,
        name: row.name,
        personId: row.contactId ?? null,
        said: row.said ?? null,
        properties: row.props,
        test: row.test,
        at: row.at.toISOString(),
      })),
      // That her Stripe account is connected, and which (C-110): never the token, which nothing exports.
      'contacts/stripe.json': stripe.map((row) => ({
        id: row.id,
        account: row.stripeAccountId,
        name: row.name,
        connectedAt: row.connectedAt.toISOString(),
        readAt: row.readAt?.toISOString() ?? null,
      })),
      // Each time she forgot someone (C-042): who on the team asked, when, where it stands and how much it
      // removed, with no name; the one-way codes that keep them from being messaged again are not exported.
      'contacts/forgets.json': forgets.map((row) => ({
        id: row.id,
        askedBy: row.askedBy,
        askedAt: row.askedAt.toISOString(),
        holdUntil: row.holdUntil.toISOString(),
        status: row.status,
        endedAt: row.endedAt?.toISOString() ?? null,
        removed: row.removed,
        copies: row.copies,
      })),
      // The links in the emails she sent (never a token: nothing keeps it) and whether each was used.
      'contacts/links.json': links.map((row) => ({
        id: row.id,
        personId: row.contactId,
        message: row.message,
        business: row.business,
        confirms: row.confirms,
        expiresAt: row.expiresAt.toISOString(),
        usedAt: row.usedAt?.toISOString() ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
    },
  };
}

/** Deleting an account deletes its people, their addresses, tags and consent history, and every merge, inside the deletion's transaction. */
export async function deleteContacts(ctx: Ctx, { accountId }: AccountDeletion) {
  await ctx.em.nativeDelete(KeptEntity, { accountId });
  await ctx.em.nativeDelete(ForgetEntity, { accountId });
  await ctx.em.nativeDelete(StripeConnectionEntity, { accountId });
  await ctx.em.nativeDelete(PreferenceTokenEntity, { accountId });
  await ctx.em.nativeDelete(EventEntity, { accountId });
  await ctx.em.nativeDelete(EventSourceEntity, { accountId });
  await ctx.em.nativeDelete(ImportRowEntity, { accountId });
  await ctx.em.nativeDelete(ImportJobEntity, { accountId });
  await ctx.em.nativeDelete(ConsentEntity, { accountId });
  await ctx.em.nativeDelete(TopicEntity, { accountId });
  await ctx.em.nativeDelete(MergeEntity, { accountId });
  await ctx.em.nativeDelete(TagEntity, { accountId });
  await ctx.em.nativeDelete(AddressEntity, { accountId });
  await ctx.em.nativeDelete(ContactEntity, { accountId });
  return {};
}

export const privacy = [onExportAccount.add(exportContacts), onDeleteAccount.add(deleteContacts)];
