import { handle } from '@buffcore/server';
import { confirmChoice, saveChoices, stopEverything, undoStop } from './link-consent.ts';
import {
  confirmLink,
  getLink,
  makeLink,
  saveLink,
  stopLink,
  undoLink,
  unsubscribeLink,
} from './link-contract.ts';
import { unsubscribeAtOnce } from './link-one-click.ts';
import { linkOf, makeOne, pageOf } from './links.ts';
import { writer } from './roles.ts';

/**
 * The pages a business's own people open from an email (C-064), and the link each one opens. The
 * pages are public: the token in the address is the whole key to one person, and every call says the
 * same for a token that was never ours, so a guesser learns nothing.
 */
export const linkRoutes = [
  handle(makeLink, async ({ body }, ctx) =>
    makeOne(ctx, await writer(ctx, 'contacts.preference_link'), body),
  ),

  handle(getLink, async ({ params }, ctx) => pageOf(ctx, await linkOf(ctx, params.token))),

  handle(saveLink, async ({ params, body }, ctx) => {
    const link = await linkOf(ctx, params.token);
    return link ? saveChoices(ctx, link, body.on) : pageOf(ctx, null);
  }),

  handle(stopLink, async ({ params }, ctx) => {
    const link = await linkOf(ctx, params.token);
    return link ? stopEverything(ctx, link) : pageOf(ctx, null);
  }),

  handle(undoLink, async ({ params }, ctx) => {
    const link = await linkOf(ctx, params.token);
    return link ? undoStop(ctx, link) : pageOf(ctx, null);
  }),

  // The mailbox's own button (C-139, RFC 8058): off the topic at once, and the same answer for every token.
  handle(unsubscribeLink, async ({ params, query }, ctx) => {
    const link = await linkOf(ctx, params.token);
    if (link) await unsubscribeAtOnce(ctx, link, query.topic);
    return { ok: true as const };
  }),

  handle(confirmLink, async ({ params }, ctx) => {
    const link = await linkOf(ctx, params.token);
    return link ? confirmChoice(ctx, link) : pageOf(ctx, null);
  }),
];
