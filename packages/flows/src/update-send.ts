import { AppError, type Ctx, enqueue } from '@buffcore/server';
import { PRICE } from './cost.ts';
import { type UpdateDelivery, UpdateDeliveryEntity } from './delivery-entity.ts';
import { gateDetail } from './flow-detail.ts';
import type { Run } from './flow-entity.ts';
import { lineFor } from './flow-line.ts';
import { withFooter } from './flow-link.ts';
import { type Outcome, type StepContext, type StepKind, skippedFor, want } from './flow-step.ts';
import { gate } from './gate.ts';
import { investorMail } from './investor-delivery.ts';
import { frameFor, frameText } from './look-frame.ts';
import { isPaused, isStopped } from './pause.ts';
import { UpdateEntity, type UpdateRow } from './update-entity.ts';
import {
  type DeliveryStatus,
  FINISH_JOB,
  GIVE_UP_HOURS,
  PAUSE_RECHECK_MINUTES,
  PENDING,
  RETRY_MINUTES,
} from './update-vocabulary.ts';
import { waitlistDeliveryRef } from './waitlist-mail.ts';

const HOUR = 3_600_000;
const MINUTE = 60_000;

/** An update and the one person's copy of it that a run is about. */
interface Ready {
  accountId: string;
  update: UpdateRow;
  copy: UpdateDelivery;
}

/** The email as it goes to one person: where, and the words with their own link at the foot. */
interface Composed {
  to: string;
  body: string;
  unsubscribeLink?: string;
  /** The mailbox's one-click unsubscribe address, off the update's topic (C-139). */
  oneClick?: string;
}

/** What `channels.send` answers once the email has gone: its record of it. */
interface Sent {
  message: { id: string };
}

/** What happened to a try at sending: it went, a package is not there, it was refused for good, or the provider is down. */
type Tried = { done: Sent } | { missing: string } | { refused: number } | { down: true };

/** The run is not for this copy any more (undone, gone, or another round's): it ends and sends nothing. */
const stopped = (): Outcome => ({ do: 'end', reason: 'undone' });

/**
 * One copy is finished (gone, skipped or given up): say so on its row, and ask the update to see whether that
 * was the last. The check runs in a job of its own, after this write has committed, so two copies that finish
 * together cannot each think the other is still to go.
 */
async function finished(
  ctx: Ctx,
  { update, copy }: Ready,
  status: DeliveryStatus,
  outcome: Outcome,
): Promise<Outcome> {
  copy.status = status;
  const key = `update-finish:${update.id}${update.investor ? `:${copy.id}` : ''}`;
  await enqueue(ctx, FINISH_JOB, { update: update.id }, { key });
  return outcome;
}

/** A copy that is not sent, and why in the run's own words. */
const skipped = (
  ctx: Ctx,
  ready: Ready,
  reason: 'noPerson' | 'noAddress' | 'noLine' | 'noAccess' | 'gateSkipped' | 'suppressed',
  detail?: Record<string, string>,
) =>
  finished(ctx, ready, 'skipped', {
    do: 'next',
    result: 'skipped',
    reason,
    ...(detail ? { detail } : {}),
  });

/**
 * The update and the copy this run is for, while the copy still waits and the run is the round she approved:
 * undone, sent already, or a later round's, there is nothing to do, so a retry, a wake that comes twice or a second
 * tap can never send twice.
 */
async function waitingFor(
  ctx: Ctx,
  accountId: string,
  run: Run,
  updateId: string,
): Promise<Ready | null> {
  const update = await ctx.em.findOne(UpdateEntity, { id: updateId, accountId });
  const copy = await ctx.em.findOne(UpdateDeliveryEntity, {
    accountId,
    updateId,
    contactId: run.subjectId,
  });
  if (!update || !copy || update.status !== 'scheduled') return null;
  if (!(PENDING as readonly string[]).includes(copy.status)) return null;
  return update.holdRef && update.holdRef === run.data.round ? { accountId, update, copy } : null;
}

/**
 * While sending is paused for bounces or spam marks (C-016) the copy waits and looks again: it goes on after Resume.
 * Whoever bounced or marked an email as spam is never sent another one. Answers what to do instead of sending.
 */
async function pausedFor(ctx: Ctx, ready: Ready, now: Date): Promise<Outcome | null> {
  const { accountId, copy } = ready;
  if (await isPaused(ctx, accountId)) {
    copy.scheduledAt = new Date(now.getTime() + PAUSE_RECHECK_MINUTES * MINUTE);
    return { do: 'wait', until: copy.scheduledAt };
  }
  return (await isStopped(ctx, accountId, copy.contactId))
    ? skipped(ctx, ready, 'suppressed')
    : null;
}

/**
 * The email for this person: their address, her line (never another put in its place), and the words framed by
 * the line's signature and her postal address, with the person's own link at the foot
 * (`contacts.preference_link`: the unsubscribe link of a marketing email). Or why there is none.
 */
async function compose(ctx: Ctx, ready: Ready): Promise<Composed | Outcome> {
  const { accountId, update, copy } = ready;
  const found = await want<{ id: string | null; email: string | null }>(ctx, 'contacts.find', {
    query: { id: copy.contactId },
  });
  if ('missing' in found) return finished(ctx, ready, 'skipped', skippedFor(found.missing));
  if (!found.done.id) return skipped(ctx, ready, 'noPerson');
  if (!found.done.email) return skipped(ctx, ready, 'noAddress');
  const line = await lineFor(ctx, 'email', copy.lineId);
  if ('missing' in line) return finished(ctx, ready, 'skipped', skippedFor(line.missing));
  if (line.done !== copy.lineId) return skipped(ctx, ready, 'noLine', { channel: 'email' });
  const framed = frameText(update.body, await frameFor(ctx, accountId, copy.lineId));
  const mail = await withFooter(ctx, copy.contactId, `update:${update.id}`, {
    channel: 'email',
    transactional: false,
    contentType: 'update',
    body: framed,
    topic: update.topic,
  });
  return {
    to: found.done.email,
    body: mail.body,
    unsubscribeLink: mail.unsubscribeLink,
    ...(mail.oneClick ? { oneClick: mail.oneClick } : {}),
  };
}

/**
 * The gate's own check for this person, at this moment, without the cost (it was held whole when she approved).
 * Answers what to do instead of sending, or nothing when it says send: a skip is said, their night waits for their
 * morning, and any other hold needs a person, so the update does not wait for it.
 */
async function verdict(ctx: Ctx, ready: Ready, mail: Composed, now: Date): Promise<Outcome | null> {
  const { accountId, update, copy } = ready;
  const ref = update.holdRef as string;
  const checked = await gate(
    ctx,
    {
      message: {
        ref,
        channel: 'email',
        transactional: false,
        contentType: 'update',
        topic: update.topic,
        subject: update.subject,
        body: mail.body,
        ...(mail.unsubscribeLink ? { unsubscribeLink: mail.unsubscribeLink } : {}),
      },
      people: [copy.contactId],
      at: now.toISOString(),
      hold: false,
      toSelf: false,
    },
    { cost: false },
  );
  const said = checked.people[0] as (typeof checked.people)[number];
  if (said.result === 'send') return null;
  if (said.result === 'hold' && said.until) {
    copy.scheduledAt = new Date(said.until);
    return { do: 'wait', until: copy.scheduledAt };
  }
  const detail = await gateDetail(ctx, accountId, ref, copy.contactId, said.reason);
  if (said.result === 'skip') return skipped(ctx, ready, 'gateSkipped', detail);
  return finished(ctx, ready, 'skipped', { do: 'hold', reason: 'gateHeld', detail });
}

/**
 * Send through `channels` by key. A provider that is down makes the call throw, and the throw must not leave the
 * half-written record of an email that never went, so the try is a savepoint that is rolled back when it fails:
 * then a retry makes one record and one email, never two.
 */
async function trySend(ctx: Ctx, ready: Ready, mail: Composed): Promise<Tried> {
  const { update, copy } = ready;
  const message = {
    lineId: copy.lineId,
    to: mail.to,
    subject: update.subject,
    body: mail.body,
    personId: copy.contactId,
    // Each person's copy its own reference, the same on every try (C-142); a round sent again is new mail.
    deliveryRef: waitlistDeliveryRef(
      update.investor ? update.id : `${update.id}:${update.holdRef}`,
      copy.contactId,
    ),
    ...(mail.oneClick ? { unsubscribe: mail.oneClick } : {}),
  };
  await ctx.em.execute('savepoint update_send');
  try {
    const sent = await want<Sent>(ctx, 'channels.send', { body: message });
    await ctx.em.execute('release savepoint update_send');
    return sent;
  } catch (error) {
    await ctx.em.execute('rollback to savepoint update_send');
    // A refusal of its own (a line that is paused, an address that is not one) is for good; the rest is an outage.
    return error instanceof AppError && error.status < 500
      ? { refused: error.status }
      : { down: true };
  }
}

/** The provider is down: wait and try again, and after a day of it stop and say so. */
async function later(ctx: Ctx, ready: Ready, now: Date): Promise<Outcome> {
  const { copy } = ready;
  const first = copy.firstFailedAt ?? now;
  copy.firstFailedAt = first;
  copy.attempts += 1;
  if (now.getTime() - first.getTime() >= GIVE_UP_HOURS * HOUR) {
    return finished(ctx, ready, 'failed', { do: 'next', result: 'skipped', reason: 'gaveUp' });
  }
  const minutes = RETRY_MINUTES[Math.min(copy.attempts, RETRY_MINUTES.length) - 1] as number;
  copy.status = 'retrying';
  copy.scheduledAt = new Date(now.getTime() + minutes * MINUTE);
  return { do: 'wait', until: copy.scheduledAt };
}

/** Send the email, and keep what came of it on the person's copy. */
async function deliver(ctx: Ctx, ready: Ready, mail: Composed, now: Date): Promise<Outcome> {
  const tried = await trySend(ctx, ready, mail);
  if ('missing' in tried) return finished(ctx, ready, 'skipped', skippedFor(tried.missing));
  if ('refused' in tried) {
    return skipped(ctx, ready, tried.refused === 401 ? 'noAccess' : 'noLine', { channel: 'email' });
  }
  if ('down' in tried) return later(ctx, ready, now);
  ready.copy.messageId = tried.done.message.id;
  ready.copy.cost = PRICE.email as number;
  return finished(ctx, ready, 'sent', { do: 'next', result: 'done', reason: 'sent' });
}

/**
 * An update's send step, for one person at their own time (C-015). The email is the draft framed by the line's
 * signature and her postal address, with this person's own link at its foot, checked by the gate for them (without
 * the cost) and sent through `channels` by key on the line she chose, once: the person's copy is one row, unique
 * for the update, that a retry finds already sent.
 */
export const sendUpdateStep: StepKind = async ({ ctx, accountId, run, step, now }: StepContext) => {
  const { update: updateId } = step.settings as { update: string };
  const ready = await waitingFor(ctx, accountId, run, updateId);
  if (!ready) return stopped();
  const held = await pausedFor(ctx, ready, now);
  if (held) return held;
  if (ready.update.investor) {
    const mail = await investorMail(ctx, ready.update, ready.copy, now);
    if (!mail) return skipped(ctx, ready, 'gateSkipped');
    if (mail.until) {
      ready.copy.scheduledAt = mail.until;
      return { do: 'wait', until: mail.until };
    }
    return deliver(ctx, ready, mail, now);
  }
  const mail = await compose(ctx, ready);
  if ('do' in mail) return mail;
  return (await verdict(ctx, ready, mail, now)) ?? deliver(ctx, ready, mail, now);
};
