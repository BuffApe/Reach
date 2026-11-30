import { handle } from '@buffcore/server';
import { gateCheck, gateSettle, getPostalAddress, setPostalAddress } from './contract.ts';
import { settleSend } from './cost.ts';
import { gate } from './gate.ts';
import { readAddress, writeAddress } from './postal.ts';
import { may } from './rights.ts';

export const routes = [
  handle(gateCheck, async ({ body }, ctx) => {
    await may(ctx, 'flows.gate_check');
    return gate(ctx, body);
  }),
  handle(gateSettle, async ({ body }, ctx) =>
    settleSend(ctx, await may(ctx, 'flows.gate_settle'), body.ref, body.people),
  ),
  handle(getPostalAddress, async (_request, ctx) => readAddress(ctx)),
  handle(setPostalAddress, async ({ body }, ctx) => {
    await may(ctx, 'flows.set_postal_address');
    return writeAddress(ctx, body.address);
  }),
];
