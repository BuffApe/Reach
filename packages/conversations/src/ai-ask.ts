import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import type { Ctx } from '@buffcore/server';
import { switchOf } from './ai-switch.ts';

/**
 * Ask a purpose, and answer null when there is nothing to use: the AI is switched off (C-032: every
 * purpose is asked here, so the one switch stops them all), or it could not answer (off, capped,
 * failing: its fallback answered), or it refused what it was given (an address or a number that got
 * through). The mail is then left exactly as it came. Anything else is a real error and goes on.
 */
export async function askAi<T>(ctx: Ctx, options: Parameters<typeof run>[1]): Promise<T | null> {
  if (!(await switchOf(ctx)).on) return null;
  try {
    const result = await run<T>(ctx, options);
    return result.fallbackUsed ? null : result.output;
  } catch (error) {
    if (error instanceof AiUnavailable || error instanceof AiInputRejected) return null;
    throw error;
  }
}
