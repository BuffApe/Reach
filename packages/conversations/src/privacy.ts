import {
  type AccountDeletion,
  type AccountPeople,
  onDeleteAccount,
  onExportAccount,
} from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import { AiDecisionEntity, AiDraftEntity, AiSuggestionEntity } from './ai-entity.ts';
import { exportAi } from './ai-export.ts';
import { AlertPreferenceEntity } from './alert-entity.ts';
import { DraftEntity } from './draft-entity.ts';
import { HolderEntity, ItemEntity, NoteEntity, ReplyLinkEntity, ThreadEntity } from './entity.ts';
import { ReminderEntity } from './reminder-entity.ts';
import { SentViewEntity } from './sent-view.ts';

/** The account's data export holds its conversations, every item and private note in them, who holds what, and what each reply answered. */
export async function exportConversations(ctx: Ctx, { accountId }: AccountPeople) {
  const [threads, items, holders, notes, replies, alerts, drafts, reminders, ai, sentViews] =
    await Promise.all([
      ctx.em.find(ThreadEntity, { accountId }),
      ctx.em.find(ItemEntity, { accountId }),
      ctx.em.find(HolderEntity, { accountId }),
      ctx.em.find(NoteEntity, { accountId }),
      ctx.em.find(ReplyLinkEntity, { accountId }),
      ctx.em.find(AlertPreferenceEntity, { accountId }),
      ctx.em.find(DraftEntity, { accountId }),
      ctx.em.find(ReminderEntity, { accountId }),
      exportAi(ctx, accountId),
      ctx.em.find(SentViewEntity, { accountId }),
    ]);
  return {
    json: {
      'conversations/threads.json': threads.map((row) => ({
        id: row.id,
        lineId: row.lineId,
        peer: row.peer,
        personId: row.personId ?? null,
        status: row.status,
        snoozedUntil: row.snoozedUntil?.toISOString() ?? null,
        spam: row.spam,
        showImages: row.showImages,
        forwardedFrom: row.forwardedFrom ?? null,
        createdAt: row.createdAt.toISOString(),
      })),
      'conversations/items.json': items.map((row) => ({
        id: row.id,
        threadId: row.threadId,
        kind: row.kind,
        direction: row.direction,
        body: row.body,
        reference: row.reference ?? null,
        mail: row.mail ?? null,
        authorId: row.authorId ?? null,
        subject: row.subject ?? null,
        copies: row.copies ?? [],
        at: row.at.toISOString(),
      })),
      'conversations/holders.json': holders.map((row) => ({
        threadId: row.threadId,
        memberId: row.memberId,
        since: row.since.toISOString(),
      })),
      'conversations/notes.json': notes.map((row) => ({
        id: row.id,
        threadId: row.threadId,
        authorId: row.authorId,
        text: row.text,
        mentions: row.mentions,
        createdAt: row.createdAt.toISOString(),
      })),
      'conversations/reply-links.json': replies.map((row) => ({
        id: row.id,
        messageId: row.messageId,
        answeredId: row.answeredId,
        peer: row.peer,
        updateId: row.updateId ?? null,
        threadId: row.threadId ?? null,
        personId: row.personId ?? null,
        kind: row.kind,
        words: row.words,
        at: row.at.toISOString(),
      })),
      // Each draft under the member who wrote it (C-111).
      'conversations/drafts.json': drafts.map((row) => ({
        id: row.id,
        authorId: row.authorId,
        threadId: row.threadId ?? null,
        forwardOf: row.forwardOf ?? null,
        lineId: row.lineId ?? null,
        to: row.to,
        cc: row.cc,
        bcc: row.bcc,
        subject: row.subject,
        body: row.body,
        files: row.files,
        startedOn: row.startedOn,
        sendAt: row.sendAt?.toISOString() ?? null,
        remindAt: row.remindAt?.toISOString() ?? null,
        updatedAt: row.updatedAt.toISOString(),
      })),
      // Each reminder under the member who set it (C-116).
      'conversations/reminders.json': reminders.map((row) => ({
        id: row.id,
        threadId: row.threadId,
        memberId: row.memberId,
        itemId: row.itemId,
        groupId: row.groupId,
        dueAt: row.dueAt.toISOString(),
        status: row.status,
        doneAt: row.doneAt?.toISOString() ?? null,
      })),
      // What the AI decided, drafted and suggested (C-022), one file each.
      ...ai,
      'conversations/alert-preferences.json': alerts.map((row) => ({
        memberId: row.memberId,
        kind: row.kind,
        on: row.on,
      })),
      // How Sent opens, for each member who made it her default (C-144).
      'conversations/sent-views.json': sentViews.map((row) => ({
        memberId: row.memberId,
        opensOn: row.opensOn,
      })),
    },
  };
}

/** Deleting an account deletes its conversations, items, holders, notes and reply links, inside the deletion's transaction. */
export async function deleteConversations(ctx: Ctx, { accountId }: AccountDeletion) {
  await ctx.em.nativeDelete(AiSuggestionEntity, { accountId });
  await ctx.em.nativeDelete(AiDraftEntity, { accountId });
  await ctx.em.nativeDelete(AiDecisionEntity, { accountId });
  await ctx.em.nativeDelete(ReminderEntity, { accountId });
  await ctx.em.nativeDelete(DraftEntity, { accountId });
  await ctx.em.nativeDelete(ReplyLinkEntity, { accountId });
  await ctx.em.nativeDelete(AlertPreferenceEntity, { accountId });
  await ctx.em.nativeDelete(SentViewEntity, { accountId });
  await ctx.em.nativeDelete(NoteEntity, { accountId });
  await ctx.em.nativeDelete(HolderEntity, { accountId });
  await ctx.em.nativeDelete(ItemEntity, { accountId });
  await ctx.em.nativeDelete(ThreadEntity, { accountId });
  return {};
}

export const privacy = [
  onExportAccount.add(exportConversations),
  onDeleteAccount.add(deleteConversations),
];
