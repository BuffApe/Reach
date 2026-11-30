import { type Ctx, callerAccountId, forbidden, handle } from '@buffcore/server';
import { investorView, sendInvestor } from './investor-update.ts';
import {
  getInvestorUpdate,
  getPlaybookUpdate,
  sendInvestorUpdate,
  startPlaybookUpdate,
} from './once-contract.ts';
import { previewUpdate, startFromPlaybook } from './once-update.ts';
import { may } from './rights.ts';

function account(ctx: Ctx) {
  const id = callerAccountId(ctx);
  if (!id) throw forbidden();
  return id;
}

export const onceRoutes = [
  handle(getPlaybookUpdate, async ({ params }, ctx) =>
    previewUpdate(ctx, account(ctx), params.key),
  ),
  handle(startPlaybookUpdate, async ({ params }, ctx) =>
    startFromPlaybook(ctx, await may(ctx, 'flows.start_playbook_update'), params.key),
  ),
  handle(getInvestorUpdate, async (_request, ctx) => investorView(ctx, account(ctx))),
  handle(sendInvestorUpdate, async ({ body }, ctx) =>
    sendInvestor(ctx, await may(ctx, 'flows.send_investor_update'), body),
  ),
];
