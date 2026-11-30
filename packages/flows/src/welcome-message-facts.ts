import type { Ctx } from '@buffcore/server';
import { want } from './flow-step.ts';

interface Reply {
  answeredId: string;
  threadId: string | null;
  at: string;
}

export async function openedMessages(ctx: Ctx, ids: readonly string[]) {
  const opened = new Set<string>();
  for (let i = 0; i < ids.length; i += 100) {
    const found = await want<{ opened: string[] }>(ctx, 'channels.message_opens', {
      query: { ids: ids.slice(i, i + 100).join(',') },
    });
    if ('done' in found) for (const id of found.done.opened) opened.add(id);
  }
  return opened;
}

export async function repliesToMessages(ctx: Ctx, ids: readonly string[]) {
  const replies: Reply[] = [];
  for (let i = 0; i < ids.length; i += 100) {
    const found = await want<{ replies: Reply[] }>(ctx, 'conversations.playbook_replies', {
      query: { ids: ids.slice(i, i + 100).join(',') },
    });
    if ('done' in found) replies.push(...found.done.replies);
  }
  return replies.sort((a, b) => b.at.localeCompare(a.at));
}
