import { handle, runAction, settingsOf } from '@buffcore/server';
import { readSite } from 'reach-extension/contract';
import { readWebsite } from './contract.ts';
import { type ReaderKind, readerFor } from './reader.ts';
import { may } from './rights.ts';

export const routes = [
  handle(readWebsite, async ({ body }, ctx) => {
    // Before anything is fetched: a role that can't read a website (a Watcher's) fetches nothing (C-125).
    await may(ctx, 'site_read.read_website');
    const { reader } = settingsOf<{ reader: ReaderKind }>(ctx.app, 'site_read');
    // The guarded fetch is here; the AI read and the profile are the `reach` extension's.
    const text = await readerFor(reader)(body.url);
    if (text === null) return { status: 'unreadable' as const };
    const answer = await runAction(ctx, readSite, { body: { text } });
    // A call held for a person's approval has no answer yet: the read is not done, so say so.
    return 'status' in answer ? answer : { status: 'unreadable' as const };
  }),
];
