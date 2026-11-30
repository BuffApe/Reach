import { useAction as askPackage, type Ctx } from '@buffcore/server';
import { z } from 'zod';

const answer = z.object({ email: z.string() });

/**
 * Where a workspace writes to Reach's team (C-130), asked of `reach` by key: the address is the host's setting
 * (`settings.reach.supportEmail`), never a string here. Empty when `reach` isn't there, so the words say nothing
 * false; the screens then offer no mail.
 */
export async function supportOf(ctx: Ctx): Promise<string> {
  const asked = await askPackage(ctx, 'reach.get_support', {});
  if (!('done' in asked)) return '';
  const read = answer.safeParse(asked.done);
  return read.success ? read.data.email : '';
}
