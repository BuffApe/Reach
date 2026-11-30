import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';
import { DIAL_SETTINGS, type DialKind, type DialSetting } from './ai-vocabulary.ts';

const stated = z.object({
  items: z.array(z.object({ kind: z.string(), setting: z.enum(DIAL_SETTINGS) })),
});

/** What the AI's steps do when nothing says otherwise: a draft a person sends (C-075). */
export const DEFAULT_SETTING: DialSetting = 'suggest';

/** The AI's dials, asked once of `knowledge` by key; a kind it doesn't name, or no `knowledge`, is Suggest. */
export interface Dials {
  /** A mail's dial, or `remember` for keeping an answer. */
  of: (kind: DialKind | 'remember') => DialSetting;
}

/**
 * The workspace's dials (C-075), asked of `knowledge` (`knowledge.ai_dials`), which keeps them: every AI
 * step reads them here. Without `knowledge` there is nothing to set and every kind is Suggest, which is
 * also what the AI does before anyone moves a dial for anything but filing.
 */
export async function dialsOf(ctx: Ctx): Promise<Dials> {
  const asked = await askPackage(ctx, 'knowledge.ai_dials');
  return dialsFrom('done' in asked ? stated.parse(asked.done).items : []);
}

/** The dials from what `knowledge` said; a kind it did not name is Suggest. */
export const dialsFrom = (items: readonly { kind: string; setting: DialSetting }[]): Dials => ({
  of: (kind) => items.find((item) => item.kind === kind)?.setting ?? DEFAULT_SETTING,
});
