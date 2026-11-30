import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';
import { z } from 'zod';

const stated = z.object({
  on: z.boolean(),
  by: z.string().nullable(),
  at: z.string().nullable(),
});

/** The AI's one switch (C-032): on, or off by someone at some time. */
export interface Switch {
  on: boolean;
  by: string | null;
  at: Date | null;
}

/**
 * Whether the AI is switched on, asked of `knowledge` by key, which keeps the switch (the Owner's).
 * Without `knowledge` there is nothing to switch, and the AI is off for another reason (it has been
 * taught nothing), so the switch reads as on and the inbox works as always.
 */
export async function switchOf(ctx: Ctx): Promise<Switch> {
  const asked = await askPackage(ctx, 'knowledge.ai_state');
  if (!('done' in asked)) return { on: true, by: null, at: null };
  const state = stated.parse(asked.done);
  return { on: state.on, by: state.by, at: state.at ? new Date(state.at) : null };
}
