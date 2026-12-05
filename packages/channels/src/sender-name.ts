import { findPeople } from '@buffcore/modules/identity';
import { useAction as askPackage, type Ctx, isAppError } from '@buffcore/server';
import { z } from 'zod';
import type { Line } from './entity.ts';

/** What `reach.get_site` answers: the business as Reach understood it, or none yet. */
const site = z.object({ profile: z.object({ businessName: z.string() }).nullable() });

/**
 * The business's name, asked of Reach by key (C-139), or null when Reach is not there, has none, or
 * cannot say: a name is what the reader sees beside the address, never a reason not to send.
 */
async function businessName(ctx: Ctx): Promise<string | null> {
  try {
    const answer = await askPackage(ctx, 'reach.get_site', {});
    if (!('done' in answer)) return null;
    const read = site.safeParse(answer.done);
    return read.success ? read.data.profile?.businessName.trim() || null : null;
  } catch (error) {
    if (isAppError(error)) return null;
    throw error;
  }
}

/**
 * The name an email carries beside its address (C-139). Someone's own address carries its owner's
 * name ("Maya Chen"), whoever sends from it with their yes (C-113). A shared one carries the writer's
 * name when the sender gives one and the address signs as the writer; otherwise the business's name
 * ("Fernwood" for hello@). Null only when none of them is known.
 */
export async function senderName(
  ctx: Ctx,
  line: Line,
  sendingAs: { name: string | null } | null,
  given: string | undefined,
): Promise<string | null> {
  if (sendingAs) return sendingAs.name;
  if (line.personal && line.ownerId) {
    const [owner] = await findPeople(ctx.em, [line.ownerId]);
    if (owner?.name) return owner.name;
  }
  if (line.signAs === 'person' && given) return given;
  return businessName(ctx);
}
