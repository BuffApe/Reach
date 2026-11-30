import type { Ctx } from '@buffcore/server';
import { savedAddress } from './checks.ts';
import { ownLine } from './flow-line.ts';
import { SignatureEntity } from './look-entity.ts';

/** What ends an email after its words. Each part is none when there is nothing to say. */
export interface Frame {
  /** The signature of the line it goes from, else its owner's. */
  signature: string | null;
  /**
   * The line that says an AI wrote it (C-076). The setting is not built yet, so nothing sets it; when it is,
   * `frameFor` fills it and every email passes here already.
   */
  disclosure: string | null;
  /** The business's postal address (C-063), as the owner saved it. */
  address: string | null;
}

/**
 * The email with its frame: its words, then the signature, the AI disclosure line and the postal address,
 * then the link at its foot when the sender has made one. "Sent with …" is the host's own line, which
 * `channels` adds under every email, so it is not here.
 */
export function frameText(body: string, frame: Frame, footer?: string): string {
  return [body, frame.signature, frame.disclosure, frame.address, footer]
    .filter((part): part is string => typeof part === 'string' && part.trim() !== '')
    .join('\n\n');
}

/**
 * The frame of an email sent from a line. The line must be one of this workspace's own (`channels` is asked by
 * key, and another workspace's line is refused with 400). A line's own signature wins (a shared address signs
 * as itself); else its owner's, the person it belongs to. Rows are found by this workspace's account, so
 * another workspace's signature is never read.
 */
export async function frameFor(ctx: Ctx, accountId: string, lineId: string): Promise<Frame> {
  const line = await ownLine(ctx, lineId);
  const own = await ctx.em.findOne(SignatureEntity, {
    accountId,
    ownerKind: 'line',
    ownerId: lineId,
  });
  const owner =
    !own && line.ownerId
      ? await ctx.em.findOne(SignatureEntity, {
          accountId,
          ownerKind: 'person',
          ownerId: line.ownerId,
        })
      : null;
  return {
    signature: (own ?? owner)?.body ?? null,
    disclosure: null,
    address: await savedAddress(ctx, accountId),
  };
}
