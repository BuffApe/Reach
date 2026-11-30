import {
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says.
  useAction as askPackage,
  type Ctx,
} from '@buffcore/server';

/**
 * Hand what a sort or a draft cost (millionths of a dollar) to `reach`, which adds it up for the
 * workspace and draws a whole cent from the balance each time the total reaches one (C-022). It is
 * asked once for each row the AI wrote (the row's own ID is the key, so asking twice counts once).
 * Without `reach` nothing is drawn; a cost that cannot be handed over never undoes the sort or the
 * draft that was already kept, which the person is waiting for.
 */
export async function carryCost(ctx: Ctx, rowId: string, micros: number) {
  if (micros <= 0) return;
  try {
    await askPackage(ctx, 'reach.carry_ai_cost', { body: { micros, reference: `ai:${rowId}` } });
  } catch {
    // The row stays; only its cost goes uncounted.
  }
}
