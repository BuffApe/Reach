import { handle } from '@buffcore/server';
import { answerDraftOn, answerForOn, retryOn, unfileOn } from './ai-answers.ts';
import { answerDraft, answerFor, getAi, listAi, retry, unfile } from './ai-contract.ts';
import { kindsOf } from './ai-kinds.ts';
import { sortsOf } from './ai-list.ts';
import { recordOf } from './ai-record.ts';
import { listKinds, listRecord } from './ai-record-contract.ts';
import { queueSort } from './ai-sort.ts';
import { aiOf } from './ai-views.ts';
import { alert, alertPausedByReach, getAlertSettings, setAlertSettings } from './alert-contract.ts';
import { alertHandover, alertOwnAddress } from './alert-senders.ts';
import {
  alertTeam,
  saveSettings,
  settingsOf,
  alertPausedByReach as tellOwnersPausedByReach,
} from './alerts.ts';
import {
  addNote,
  assign,
  cancelReminder,
  deleteDraft,
  getThread,
  linkReply,
  list,
  listDrafts,
  listReplies,
  listSent,
  notSpam,
  open,
  reply,
  saveDraft,
  search,
  showImages,
  take,
  updateThread,
  write,
} from './contract.ts';
import { discardDraft, draftsOf, keepDraft } from './drafts.ts';
import { assignThread, takeThread } from './holder.ts';
import { addNoteTo } from './notes.ts';
import { playbookReplies, repliesToMessages } from './playbook-replies.ts';
import { cancelReminder as cancelReminderOn } from './reminders.ts';
import { replyTo } from './reply.ts';
import { linkFor, repliesTo } from './reply-links.ts';
import { replyingOn } from './replying.ts';
import { allowed, callerOf } from './roles.ts';
import { searchItems } from './search.ts';
import { sentOf } from './sent.ts';
import { keepSentView, sentViewOf } from './sent-view.ts';
import { getSentView, setSentView } from './sent-view-contract.ts';
import { alwaysShowImages, clearSpam } from './spam.ts';
import { changeThread, openFrom, pageOfThreads, threadOf, threadWithItems } from './threads.ts';
import { writeMail } from './write.ts';

// Everyone reads (`callerOf`); what answers, holds or notes asks `allowed` for its own action (C-125):
// a watcher holds only the private note.
export const routes = [
  handle(open, async ({ body }, ctx) => {
    const caller = await allowed(ctx, 'conversations.open');
    const opened = await openFrom(ctx, caller, body);
    await alertOwnAddress(ctx, caller, body, opened);
    await queueSort(ctx, opened);
    return opened;
  }),

  // The AI's sort and drafts (C-022): everyone reads them; answering and using a draft need their action.
  handle(getAi, async ({ params }, ctx) => {
    const caller = await callerOf(ctx);
    return aiOf(ctx, await threadOf(ctx, caller.accountId, params.id));
  }),

  handle(listAi, async ({ query }, ctx) => sortsOf(ctx, await callerOf(ctx), query.ids)),

  // What the AI did (C-032): every sort and draft, read from the AI's own rows; everyone in the workspace reads it.
  handle(listRecord, async ({ query }, ctx) => recordOf(ctx, await callerOf(ctx), query)),

  // What fell into each kind this week (C-075), for the AI's dial screen; everyone in the workspace reads it.
  handle(listKinds, async ({ query }, ctx) =>
    kindsOf(ctx, (await callerOf(ctx)).accountId, query.weekFrom),
  ),

  handle(answerFor, async ({ params, body }, ctx) =>
    answerForOn(ctx, await allowed(ctx, 'conversations.answer_for'), params.id, body.answer),
  ),

  handle(answerDraft, async ({ params, body }, ctx) =>
    answerDraftOn(ctx, await allowed(ctx, 'conversations.answer_draft'), params.id, body.action),
  ),

  handle(unfile, async ({ params }, ctx) =>
    unfileOn(ctx, await allowed(ctx, 'conversations.unfile'), params.id),
  ),

  handle(retry, async ({ params }, ctx) =>
    retryOn(ctx, await allowed(ctx, 'conversations.retry_ai'), params.id),
  ),

  handle(list, async ({ query }, ctx) => pageOfThreads(ctx, await callerOf(ctx), query)),

  handle(getThread, async ({ params }, ctx) => {
    const caller = await callerOf(ctx);
    return {
      ...(await threadWithItems(ctx, caller, params.id)),
      replying: await replyingOn(ctx, caller, params.id),
    };
  }),

  handle(linkReply, async ({ body }, ctx) =>
    linkFor(ctx, await allowed(ctx, 'conversations.link_reply'), body),
  ),

  handle(playbookReplies, async ({ query }, ctx) =>
    repliesToMessages(ctx, (await callerOf(ctx)).accountId, query.ids),
  ),

  handle(listReplies, async ({ query }, ctx) => repliesTo(ctx, await callerOf(ctx), query)),

  handle(take, async ({ params }, ctx) =>
    takeThread(ctx, await allowed(ctx, 'conversations.take'), params.id),
  ),

  handle(assign, async ({ params, body }, ctx) => {
    const caller = await allowed(ctx, 'conversations.assign');
    const handed = await assignThread(ctx, caller, params.id, body.memberId);
    await alertHandover(ctx, caller, params.id, body.memberId);
    return handed;
  }),

  handle(updateThread, async ({ params, body }, ctx) => ({
    thread: await changeThread(
      ctx,
      await allowed(ctx, 'conversations.update_thread'),
      params.id,
      body,
    ),
  })),

  handle(reply, async ({ params, body }, ctx) =>
    replyTo(ctx, await allowed(ctx, 'conversations.reply'), params.id, body.text, body.remindAt),
  ),

  // "Remind me if no reply" (C-116) is set with a send; here it is ended.
  handle(cancelReminder, async ({ params }, ctx) =>
    cancelReminderOn(ctx, await allowed(ctx, 'conversations.cancel_reminder'), params.id),
  ),

  // Writing to anyone (C-111): a new email, reply all and forward, the drafts kept as she types, and Sent.
  handle(write, async ({ body }, ctx) =>
    writeMail(ctx, await allowed(ctx, 'conversations.write'), body),
  ),

  handle(saveDraft, async ({ params, body }, ctx) =>
    keepDraft(ctx, await allowed(ctx, 'conversations.save_draft'), params.id, body),
  ),

  handle(deleteDraft, async ({ params }, ctx) =>
    discardDraft(ctx, await allowed(ctx, 'conversations.delete_draft'), params.id),
  ),

  handle(listDrafts, async ({ query }, ctx) => draftsOf(ctx, await callerOf(ctx), query)),

  handle(listSent, async ({ query }, ctx) => sentOf(ctx, await callerOf(ctx), query)),

  // How Sent opens (C-144): each member's own, a watcher's too.
  handle(getSentView, async (_req, ctx) => sentViewOf(ctx, await callerOf(ctx))),

  handle(setSentView, async ({ body }, ctx) =>
    keepSentView(ctx, await allowed(ctx, 'conversations.set_sent_view'), body.opensOn),
  ),

  handle(addNote, async ({ params, body }, ctx) => ({
    note: await addNoteTo(
      ctx,
      await allowed(ctx, 'conversations.note'),
      params.id,
      body.text,
      body.mentions,
    ),
  })),

  // Spam and pictures (C-112): "Not spam" and "Always show from this sender".
  handle(notSpam, async ({ params }, ctx) =>
    clearSpam(ctx, await allowed(ctx, 'conversations.not_spam'), params.id),
  ),

  handle(showImages, async ({ params }, ctx) =>
    alwaysShowImages(ctx, await allowed(ctx, 'conversations.show_images'), params.id),
  ),

  handle(search, async ({ query }, ctx) => searchItems(ctx, await callerOf(ctx), query)),

  // Alerts (C-024): everyone reads and changes their own, a watcher too; the team is told by key.
  handle(getAlertSettings, async (_req, ctx) => settingsOf(ctx, await callerOf(ctx))),

  handle(setAlertSettings, async ({ body }, ctx) =>
    saveSettings(ctx, await allowed(ctx, 'conversations.set_alert_settings'), body),
  ),

  handle(alert, async ({ body }, ctx) =>
    alertTeam(ctx, await allowed(ctx, 'conversations.alert'), body),
  ),

  // Reach's team paused a workspace's sending (C-130): its owners are told, by an operator's call through `flows`.
  handle(alertPausedByReach, async ({ body }, ctx) => tellOwnersPausedByReach(ctx, body)),
];
