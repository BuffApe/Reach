import { type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import {
  addAddress,
  addDomain,
  addLine,
  checkDomain,
  freeSplit,
  getLine,
  getMessage,
  keepProvider,
  listDomains,
  listLines,
  listMessages,
  mailAt,
  quote,
  receive,
  receiveHere,
  send,
  sendingFrom,
  setCatchAll,
  testSplit,
  undoSplit,
  updateLine,
} from './contract.ts';
import {
  addAddressOn,
  createDomain,
  checkDomain as lookAtDomain,
  pageOfDomains,
} from './domains.ts';
import { toLine } from './entity.ts';
import { forwardingOf, keepLine, sendTest } from './forward.ts';
import { getForwarding, keepForwarding, testForwarding } from './forward-contract.ts';
import { takeInboundMail } from './inbound-mail.ts';
import { takeMail } from './inbound-mail-contract.ts';
import { changeLine, createLine, lineOf, pageOfLines } from './lines.ts';
import { messageOpens, opensOf } from './message-opens.ts';
import {
  factsOfMessage,
  pageOfMessages,
  priceOf,
  sendMessage,
  takeFromProvider,
} from './messages.ts';
import { giveAddressTo } from './own-address.ts';
import { fromProvider } from './provider-door.ts';
import { mailToday, startReceiving, setCatchAll as turnCatchAll } from './receive.ts';
import { recordSourceInUse } from './record-source.ts';
import { may } from './rights.ts';
import { grantFor, sendAsOf, takeBack } from './send-as.ts';
import { giveAddress, grantSendAs, listSendAs, takeBackSendAs } from './send-as-contract.ts';
import { listSendingCounts } from './sending-contract.ts';
import { sendingCounts } from './sending-counts.ts';
import { freeAddresses, sendSplitTest, startSplit, undoSplit as undoKeeping } from './split.ts';
import { activityOfWorkspaces, linesOfWorkspace } from './workspaces.ts';
import { listWorkspaceActivity, listWorkspaceLines } from './workspaces-contract.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

/** The signed-in person: a line's owner, and who may see a private line's messages. */
const person = (ctx: Ctx) => {
  if (!ctx.actor) throw forbidden();
  return ctx.actor.id;
};

export const routes = [
  // Reach's operators' (C-128): the console's workspaces, which act for no workspace.
  handle(listWorkspaceActivity, async (_req, ctx) => activityOfWorkspaces(ctx)),
  handle(listWorkspaceLines, async ({ params }, ctx) => linesOfWorkspace(ctx, params.accountId)),
  // And the console's `/sending` (C-130): what each workspace sent and what bounced, counts only.
  handle(listSendingCounts, async ({ query }, ctx) =>
    sendingCounts(ctx, new Date(query.from), query.zone),
  ),

  handle(addLine, async ({ body }, ctx) => ({
    line: await createLine(ctx, await may(ctx, 'channels.add_line'), person(ctx), body),
  })),

  handle(listLines, async ({ query }, ctx) => pageOfLines(ctx, account(ctx), query)),

  handle(getLine, async ({ params }, ctx) => ({
    line: toLine(await lineOf(ctx, account(ctx), params.id)),
  })),

  handle(updateLine, async ({ params, body }, ctx) => ({
    line: await changeLine(
      ctx,
      await may(ctx, 'channels.update_line'),
      person(ctx),
      params.id,
      body,
    ),
  })),

  handle(listMessages, async ({ query }, ctx) =>
    pageOfMessages(ctx, account(ctx), person(ctx), query),
  ),

  handle(messageOpens, async ({ query }, ctx) =>
    opensOf(ctx, account(ctx), person(ctx), query.ids),
  ),

  handle(getMessage, async ({ params }, ctx) =>
    factsOfMessage(ctx, account(ctx), person(ctx), params.id),
  ),

  handle(quote, async ({ query }, ctx) => priceOf(ctx, account(ctx), query)),

  handle(send, async ({ body }, ctx) => ({
    message: await sendMessage(ctx, await may(ctx, 'channels.send'), body, person(ctx)),
  })),

  handle(addDomain, async ({ body }, ctx) => ({
    domain: await createDomain(ctx, await may(ctx, 'channels.add_domain'), body),
  })),

  handle(listDomains, async ({ query }, ctx) => pageOfDomains(ctx, account(ctx), query)),

  // What the server sends from when it is never her own address (C-144), before any domain is named.
  handle(sendingFrom, async (_req, ctx) => {
    account(ctx);
    return { server: (await recordSourceInUse(ctx)).sender ?? null };
  }),

  handle(checkDomain, async ({ params }, ctx) => ({
    domain: await lookAtDomain(ctx, await may(ctx, 'channels.check_domain'), params.id),
  })),

  // Mail coming in on her own domain (C-101): the way, where it goes today, and "Catch everything else".
  handle(receiveHere, async ({ params, body }, ctx) => ({
    domain: await startReceiving(ctx, await may(ctx, 'channels.receive_here'), params.id, body),
  })),

  handle(mailAt, async ({ params }, ctx) => mailToday(ctx, account(ctx), params.id)),

  handle(setCatchAll, async ({ params, body }, ctx) => ({
    domain: await turnCatchAll(ctx, await may(ctx, 'channels.set_catch_all'), params.id, body.on),
  })),

  // Keeping her provider for some inboxes (C-117): the steps, the test mail, freeing up, and the undo.
  handle(keepProvider, async ({ params, body }, ctx) => ({
    domain: await startSplit(ctx, await may(ctx, 'channels.keep_provider'), params.id, body),
  })),

  handle(testSplit, async ({ params }, ctx) => ({
    domain: await sendSplitTest(ctx, await may(ctx, 'channels.test_split'), person(ctx), params.id),
  })),

  handle(freeSplit, async ({ params }, ctx) => ({
    domain: await freeAddresses(ctx, await may(ctx, 'channels.free_split'), params.id),
  })),

  handle(undoSplit, async ({ params }, ctx) => ({
    domain: await undoKeeping(ctx, await may(ctx, 'channels.undo_split'), params.id),
  })),

  handle(addAddress, async ({ params, body }, ctx) => ({
    line: await addAddressOn(
      ctx,
      await may(ctx, 'channels.add_address'),
      person(ctx),
      params.id,
      body,
    ),
  })),

  // Keep using Gmail or Outlook (C-099): the steps, the test, and the line kept. A Watcher only looks.
  handle(getForwarding, async ({ query }, ctx) => ({
    forwarding: await forwardingOf(ctx, account(ctx), query.from),
  })),

  handle(testForwarding, async ({ body }, ctx) => ({
    forwarding: await sendTest(
      ctx,
      await may(ctx, 'channels.test_forwarding'),
      person(ctx),
      body.from,
    ),
  })),

  handle(keepForwarding, async ({ body }, ctx) => ({
    forwarding: await keepLine(ctx, await may(ctx, 'channels.keep_forwarding'), body),
  })),

  handle(receive, async ({ params, body }, ctx) => ({
    status: await takeFromProvider(ctx, fromProvider(ctx), params.kind, body),
  })),

  // Real mail from the inbound-mail extension, placed on the lines it was delivered to (C-098).
  handle(takeMail, async ({ body }, ctx) => takeInboundMail(ctx, body)),

  // Who may send as whom (C-113), and an address of one's own for a teammate.
  handle(listSendAs, async ({ params }, ctx) => sendAsOf(ctx, account(ctx), params.id)),

  handle(grantSendAs, async ({ params, body }, ctx) => ({
    grant: await grantFor(
      ctx,
      await may(ctx, 'channels.grant_send_as'),
      person(ctx),
      params.id,
      body,
    ),
  })),

  handle(takeBackSendAs, async ({ params }, ctx) => ({
    grant: await takeBack(
      ctx,
      await may(ctx, 'channels.take_back_send_as'),
      person(ctx),
      params.id,
      params.grantId,
    ),
  })),

  handle(giveAddress, async ({ params }, ctx) => ({
    line: await giveAddressTo(ctx, await may(ctx, 'channels.give_address'), params.userId),
  })),
];
