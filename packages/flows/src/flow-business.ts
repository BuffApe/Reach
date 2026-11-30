import type { Ctx } from '@buffcore/server';
import { want } from './flow-step.ts';

/**
 * The business's name as Reach understood it from its site, asked of `reach` by key: it fills `{product}` and
 * names the sender on a preferences page. None when `reach` is not there or has not read the site yet.
 */
export async function businessName(ctx: Ctx): Promise<string | null> {
  const site = await want<{ profile: { businessName: string } | null }>(ctx, 'reach.get_site', {});
  return 'done' in site ? (site.done.profile?.businessName ?? null) : null;
}
