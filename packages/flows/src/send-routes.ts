import { callerAccountId, forbidden, handle } from '@buffcore/server';
import { listProductSends, sendOne, sendStatus } from './send-contract.ts';
import { productSends, whyOf } from './send-list.ts';
import { requestOf, takeSend } from './send-take.ts';

/**
 * One email from her product (C-137): the send and its status take her key in the body, as the events
 * route does; the list is the owner's, for a person's Recent and Sent.
 */
export const sendRoutes = [
  handle(sendOne, async ({ body }, ctx) => takeSend(ctx, body)),
  handle(sendStatus, async ({ body }, ctx) => {
    const row = await requestOf(ctx, body.key, body.id);
    return { id: row.id, status: row.status, why: whyOf(ctx, row) };
  }),
  handle(listProductSends, async ({ query }, ctx) => {
    const accountId = callerAccountId(ctx);
    if (!accountId) throw forbidden();
    return { items: await productSends(ctx, accountId, query) };
  }),
];
