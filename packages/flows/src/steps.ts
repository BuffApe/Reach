import type { Ctx, useAction } from '@buffcore/server';
import { act } from './flow-system.ts';
import { kindOf, type Message, missing } from './message.ts';
import { quietHours } from './quiet.ts';
import type { Check, Kind, Reason, Result } from './vocabulary.ts';

/** What one check decided, with the few words that fill its sentence. */
export interface Step {
  check: Check;
  result: Result;
  reason: Reason;
  detail: Record<string, string>;
  /** The next 8 am where the person is, when quiet hours hold the send. */
  until?: Date;
}

/** A message the gate checks: what it says, and what it is about. */
export interface Checked extends Message {
  topic?: string | undefined;
}

/** A person as `contacts` knows them: who, and their time zone with where it came from. */
export interface Known {
  id: string | null;
  zone: { name: string; from: 'file' | 'area-code' | 'business' } | null;
}

interface Standing {
  allowed: boolean;
  state: 'agreed' | 'not-agreed' | 'stopped' | 'unknown';
}

/**
 * Ask another package by key. Nothing but an answer counts: a package that is not there, an
 * action that waits for approval, or one that is not offered all leave the question unanswered (null).
 */
export async function ask<T>(
  ctx: Ctx,
  key: string,
  input: Parameters<typeof useAction>[2],
): Promise<T | null> {
  const used = await act(ctx, key, input);
  return 'done' in used ? (used.done as T) : null;
}

export const step = (
  check: Check,
  result: Result,
  reason: Reason,
  detail: Record<string, string> = {},
): Step => ({ check, result, reason, detail });

/** `contacts` is not there (or would not answer): nothing can be checked, so the person is held. */
export const uncheckedStep = (message: Checked): Step =>
  step('consent', 'hold', 'consentUnchecked', { channel: message.channel });

/** Nobody in this workspace has that ID: there is no one to send to. */
export const nobodyStep = (): Step => step('consent', 'skip', 'consentNobody');

/**
 * What a stop means for a receipt, a sign-in code or a password reset, each with its own reason so the
 * answer says which rule applied. By email a stop ends marketing, and these still go (what C-064's
 * pages and the Home pause banner promise). For texts a STOP ends every text, these included, as the
 * law requires. No stop: they skip marketing consent, as the law allows.
 */
function transactionalStep(
  channel: Checked['channel'],
  state: Standing['state'],
  about: Record<string, string>,
): Step {
  if (state !== 'stopped') return step('consent', 'send', 'consentTransactional', about);
  return channel === 'email'
    ? step('consent', 'send', 'consentTransactionalAfterStop', about)
    : step('consent', 'skip', 'consentStoppedText', about);
}

/**
 * Consent for the channel and topic, asked of `contacts` by key. Without it nothing can be checked, so
 * the person is held: never sent unchecked. A marketing message needs their yes, and a stop covers
 * every channel and topic. A transactional one skips marketing consent (see `transactionalStep` for a stop).
 */
export async function consentStep(
  ctx: Ctx,
  person: string,
  message: Checked,
  kind: Kind,
): Promise<Step> {
  const { channel, topic } = message;
  // A receipt or a sign-in code is about no topic: only a stop is asked of it.
  const about: Record<string, string> = {
    channel,
    ...(kind === 'marketing' && topic ? { topic } : {}),
  };
  const answer = await ask<Standing>(ctx, 'contacts.can_send', { query: { id: person, ...about } });
  if (!answer) return step('consent', 'hold', 'consentUnchecked', about);
  if (kind === 'transactional') return transactionalStep(channel, answer.state, about);
  if (answer.state === 'stopped') return step('consent', 'skip', 'consentStopped', about);
  if (answer.allowed) {
    return step('consent', 'send', topic ? 'consentTopicAgreed' : 'consentAgreed', about);
  }
  // Not agreed, and not a stop: they said no, or have not answered (no answer is never a yes).
  const said = answer.state === 'not-agreed';
  const reason: Reason = topic
    ? said
      ? 'consentTopicNotAgreed'
      : 'consentTopicUnknown'
    : said
      ? 'consentNotAgreed'
      : 'consentUnknown';
  return step('consent', 'skip', reason, about);
}

/**
 * The words a message must carry. A marketing email needs its unsubscribe link and a text its STOP
 * line, so one without is held for its sender to fix. Marketing in disguise is said, once it has them.
 * `loopback`: development and tests take the app's own http address as the link (C-139).
 */
export function contentStep(message: Checked, loopback = false): Step {
  const { kind, disguised } = kindOf(message);
  const detail = { channel: message.channel };
  const lacking = missing(message, kind, loopback);
  if (lacking === 'noUnsubscribe') return step('content', 'hold', 'contentNoUnsubscribe', detail);
  if (lacking === 'noStop') return step('content', 'hold', 'contentNoStop', detail);
  if (disguised) {
    return step('content', 'send', 'contentDisguised', {
      ...detail,
      contentType: message.contentType ?? '',
    });
  }
  if (kind === 'transactional') return step('content', 'send', 'contentTransactional', detail);
  return step(
    'content',
    'send',
    message.channel === 'email' ? 'contentUnsubscribe' : 'contentStop',
    detail,
  );
}

/**
 * Quiet hours, 9 pm to 8 am where the person is: a later send waits for 8 am. A transactional
 * message (a sign-in code, a receipt) is not held by them.
 */
export function quietStep(known: Known, kind: Kind, at: Date): Step {
  const zone = known.zone;
  const detail: Record<string, string> = zone ? { zone: zone.name, from: zone.from } : {};
  if (kind === 'transactional') return step('quiet-hours', 'send', 'quietTransactional', detail);
  const quiet = zone ? quietHours(zone.name, at) : { quiet: false, until: null };
  if (quiet.until)
    return { ...step('quiet-hours', 'hold', 'quietOver', detail), until: quiet.until };
  return step('quiet-hours', 'send', 'quietClear', detail);
}
