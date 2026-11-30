import { AppError, type Ctx } from '@buffcore/server';
import type { z } from 'zod';
import type { aiDial } from './contract.ts';
import { DialEntity, type KnowledgeDial } from './entity.ts';
import {
  choosable,
  DIAL_KINDS,
  DIAL_THRESHOLD,
  type DialKind,
  type DialSetting,
  LOCKED_KINDS,
  startOf,
} from './vocabulary.ts';

type Dial = z.infer<typeof aiDial>;

/** A dial as the contract says it: the row if someone moved it, else the cautious start. */
function shown(kind: DialKind, row: KnowledgeDial | null | undefined): Dial {
  return {
    kind,
    setting: row?.setting ?? startOf(kind),
    locked: LOCKED_KINDS.includes(kind),
    threshold: row?.threshold ?? DIAL_THRESHOLD,
    by: row?.changedBy ?? null,
    at: row?.changedAt?.toISOString() ?? null,
  };
}

/** Every dial of a workspace, in the order the screen lists them. */
export async function dialsOf(ctx: Ctx, accountId: string): Promise<Dial[]> {
  const rows = await ctx.em.find(DialEntity, { accountId });
  return DIAL_KINDS.map((kind) =>
    shown(
      kind,
      rows.find((row) => row.kind === kind),
    ),
  );
}

/**
 * Move one dial, as the Owner. A setting the kind may not take (Alone on a reply, Ask first or Alone on
 * a locked kind) is refused with 400 and nothing changes; moving it to where it already is keeps
 * nothing new, so who moved it last stays who did.
 */
export async function moveDial(
  ctx: Ctx,
  accountId: string,
  memberId: string,
  kind: DialKind,
  setting: DialSetting,
): Promise<Dial> {
  if (!choosable(kind).includes(setting)) {
    throw new AppError({
      code: 'bad_request',
      status: 400,
      messageKey: 'knowledge.errors.dialNotAllowed',
    });
  }
  const row = await ctx.em.findOne(DialEntity, { accountId, kind });
  const now = shown(kind, row);
  if (now.setting === setting) return now;
  const fields = { setting, changedBy: memberId, changedAt: new Date() };
  const saved = row
    ? Object.assign(row, fields)
    : ctx.em.create(DialEntity, {
        accountId,
        kind,
        locked: LOCKED_KINDS.includes(kind),
        threshold: DIAL_THRESHOLD,
        ...fields,
      });
  await ctx.em.flush();
  return shown(kind, saved);
}
