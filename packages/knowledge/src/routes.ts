import { type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import { dialsOf, moveDial } from './ai-dial.ts';
import { stateOf, switchTo } from './ai-switch.ts';
import {
  aiDials,
  aiState,
  forget,
  list,
  recall,
  remember,
  setAiDial,
  setAiSwitch,
  update,
} from './contract.ts';
import { change, erase, keep, pageOfItems, recallFor } from './items.ts';
import { may } from './rights.ts';

const account = (ctx: Ctx) => {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  return accountId;
};

export const routes = [
  // The AI's one switch (C-032): anyone in the workspace reads it; only the Owner turns it off or on.
  handle(aiState, async (_request, ctx) => stateOf(ctx, account(ctx))),
  handle(setAiSwitch, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'knowledge.set_ai_switch');
    // `may` has seen a signed-in caller whose role holds the right, so the actor is there.
    return switchTo(ctx, accountId, (ctx.actor as { id: string }).id, body.on);
  }),
  // The AI's dial for each kind (C-075): anyone in the workspace reads them; only the Owner moves one.
  handle(aiDials, async (_request, ctx) => ({ items: await dialsOf(ctx, account(ctx)) })),
  handle(setAiDial, async ({ body }, ctx) => {
    const accountId = await may(ctx, 'knowledge.set_ai_dial');
    return moveDial(ctx, accountId, (ctx.actor as { id: string }).id, body.kind, body.setting);
  }),
  handle(remember, async ({ body }, ctx) => keep(ctx, await may(ctx, 'knowledge.remember'), body)),
  handle(recall, async ({ query }, ctx) => recallFor(ctx, account(ctx), query)),
  handle(list, async ({ query }, ctx) => pageOfItems(ctx, account(ctx), query)),
  handle(update, async ({ params, body }, ctx) =>
    change(ctx, await may(ctx, 'knowledge.update'), params.id, body.text),
  ),
  handle(forget, async ({ body }, ctx) => erase(ctx, await may(ctx, 'knowledge.forget'), body)),
];
