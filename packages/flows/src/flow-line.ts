import { AppError, type Ctx } from '@buffcore/server';
import { defaultLine } from './default-line.ts';
import { type Wanted, want } from './flow-step.ts';
import type { Channel } from './vocabulary.ts';

/** A line as `channels` lists it: what it is, whether it can send texts, and whether it is on. */
export interface Line {
  id: string;
  kind: string;
  capabilities: string;
  status: string;
  /** The address and the person it belongs to, which the frame reads (C-088). */
  address?: string;
  ownerId?: string | null;
  /** Someone's own address (C-113), and whether the line reaches anyone yet (its domain is ready, Q7). */
  personal?: boolean;
  ready?: boolean;
}

/** Whether a line can send on the channel: an active email line for email, an active phone line that texts for a text. */
const usable = (line: Line, channel: Channel) =>
  channel === 'email'
    ? line.kind === 'email' && line.status === 'active'
    : line.kind === 'phone' &&
      line.status === 'active' &&
      (line.capabilities === 'texts' || line.capabilities === 'both');

/**
 * The line to send on, asked of `channels` by key (first page of its lines), so a flow holds no line ID of
 * its own. The line a template names (`preferred`) when it can send on the channel, else the workspace's
 * `defaultLine` among its active lines for it; none when there is not one.
 */
export async function lineFor(
  ctx: Ctx,
  channel: Channel,
  preferred?: string | null,
): Promise<Wanted<string | null>> {
  const listed = await want<{ items: Line[] }>(ctx, 'channels.list_lines', {
    query: { limit: 100 },
  });
  if ('missing' in listed) return listed;
  const lines = listed.done.items.filter((one) => usable(one, channel));
  const chosen = preferred ? lines.find((one) => one.id === preferred) : undefined;
  return { done: (chosen ?? defaultLine(lines))?.id ?? null };
}

/**
 * A line an owner names for a template, a signature or a frame must be one of this workspace's own, asked of
 * `channels` by key (first page of its lines): another workspace's line ID, or any ID where `channels` is not
 * there, is refused (400) and nothing is stored, so nothing holds an ID from anywhere else. Answers the line.
 */
export async function ownLine(ctx: Ctx, lineId: string): Promise<Line> {
  const listed = await want<{ items: Line[] }>(ctx, 'channels.list_lines', {
    query: { limit: 100 },
  });
  const found = 'done' in listed ? listed.done.items.find((one) => one.id === lineId) : undefined;
  if (!found) {
    throw new AppError({
      code: 'bad_request',
      status: 400,
      messageKey: 'flows.errors.notYourLine',
    });
  }
  return found;
}

/** `ownLine`, when only the refusal matters. */
export const refuseForeignLine = async (ctx: Ctx, lineId: string): Promise<void> => {
  await ownLine(ctx, lineId);
};

/**
 * Each line a flow's send steps go from (their Sent from, C-144) must be the workspace's own: one that
 * is not refuses the whole list (400) before anything is kept.
 */
export async function refuseForeignStepLines(
  ctx: Ctx,
  steps: readonly { kind: string; settings: unknown }[],
): Promise<void> {
  const named = steps.flatMap((step) => {
    const line = step.kind === 'send' ? (step.settings as { line?: string }).line : undefined;
    return line ? [line] : [];
  });
  for (const line of new Set(named)) await refuseForeignLine(ctx, line);
}
