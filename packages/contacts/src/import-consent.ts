import type { Ctx } from '@buffcore/server';
import { type Standings, standingOf } from './consent.ts';
import { type Consent, ConsentEntity } from './entity.ts';
import type { Said } from './import-people.ts';
import { topicAnswersOf } from './topic-consent.ts';
import {
  ASKED_BY_THE_FILE,
  CONSENT_CHANNELS,
  type ConsentChannel,
  type ConsentSource,
} from './vocabulary.ts';

/** An answer an import brings: what was said, where it came from, the file or note behind it, and when. */
export interface Brought {
  state: Exclude<Said, 'unknown'>;
  source: ConsentSource;
  evidence: string;
  at: Date;
}

/**
 * The channels an import (or an event) writes an answer on, or none. A stop counts on every channel
 * and is written unless they already stopped there. Any other answer is about the one channel it
 * names (email unless said), and is never written over a stop: it fills in a person who has not
 * answered, or makes a yes a no. It never turns a recorded answer into a yes, and nothing here
 * defaults anyone to yes.
 */
export function channelsFor(
  answers: Standings | undefined,
  state: Brought['state'],
  channel: ConsentChannel = 'email',
): ConsentChannel[] {
  if (state === 'stopped') {
    return CONSENT_CHANNELS.filter((each) => standingOf(answers, each) !== 'stopped');
  }
  const held = standingOf(answers, channel);
  if (held === 'stopped' || held === state) return [];
  return held === 'unknown' || (held === 'agreed' && state === 'not-agreed') ? [channel] : [];
}

/**
 * A yes to "did they agree to email?" also counts for the Newsletter and Product updates (C-059),
 * and for no other topic: Offers and every topic she adds ask first. It is written beside the
 * channel's own yes, from the same file or event, and not over what the person already said about
 * the topic themselves.
 */
export async function writeStarters(
  ctx: Ctx,
  accountId: string,
  contactId: string,
  written: readonly Consent[],
  brought: Brought,
): Promise<void> {
  if (!written.some((row) => row.channel === 'email' && row.state === 'agreed')) return;
  const said = (await topicAnswersOf(ctx, accountId, [contactId])).get(contactId);
  for (const topic of ASKED_BY_THE_FILE) {
    if (said?.get(topic)?.email) continue;
    ctx.em.create(ConsentEntity, { accountId, contactId, channel: 'email', topic, ...brought });
  }
}

/** Write an answer for a person as new rows of their history, where the rules above allow. */
export function writeAnswer(
  ctx: Ctx,
  accountId: string,
  contactId: string,
  answers: Standings | undefined,
  brought: Brought,
  channel: ConsentChannel = 'email',
): Consent[] {
  return channelsFor(answers, brought.state, channel).map((each) =>
    ctx.em.create(ConsentEntity, { accountId, contactId, channel: each, ...brought }),
  );
}
