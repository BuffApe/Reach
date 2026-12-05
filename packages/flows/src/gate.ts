import { type Ctx, callerAccountId, forbidden } from '@buffcore/server';
import type { z } from 'zod';
import { fatigueStep, marketingEmail, postalStep, savedAddress, spamStep } from './checks.ts';
import type { gateCheck } from './contract.ts';
import { costOf } from './cost.ts';
import { dailyStep, roomToday } from './daily.ts';
import { GateDecisionEntity } from './entity.ts';
import { kindOf, loopbackAllowed } from './message.ts';
import { isPaused } from './pause.ts';
import {
  ask,
  type Checked,
  consentStep,
  contentStep,
  type Known,
  nobodyStep,
  quietStep,
  type Step,
  uncheckedStep,
} from './steps.ts';
import { DEFAULT_LIMIT, type Result, reasonKey } from './vocabulary.ts';
import type { WaitlistEntry } from './waitlist-entity.ts';
import { weeklyLimitOf } from './weekly-limit.ts';

type Body = z.infer<typeof gateCheck.body>;

const NOBODY: Known = { id: null, zone: null };

function keepDecision(ctx: Ctx, accountId: string, ref: string, person: string, step: Step) {
  ctx.em.create(GateDecisionEntity, {
    accountId,
    messageRef: ref,
    contactId: person,
    checkName: step.check,
    result: step.result,
    reason: step.reason,
    detail: step.detail,
    at: new Date(),
  });
}

/** What is the same for everyone in one call: the weekly limit, and the checks that are about the message. */
interface Shared {
  accountId: string;
  /** What the sending part calls the message: its own earlier sends are not counted against it. */
  ref: string;
  limit: number;
  /** Spam signals and the postal address, for a marketing email; none for anything else. */
  about: Step[];
}

/**
 * The checks a message passes through for one person, in order, stopping at the first that does not
 * say send: consent, fatigue, the words it must carry, spam signals, the postal address, quiet hours.
 */
async function stepsFor(ctx: Ctx, person: string, message: Checked, at: Date, shared: Shared) {
  const { kind } = kindOf(message);
  const known = await ask<Known>(ctx, 'contacts.find', { query: { id: person } });
  const steps: Step[] = [];
  /** Keep a check's decision; only a send goes on to the next check. */
  const keep = (one: Step) => {
    steps.push(one);
    return one.result === 'send';
  };
  // Without contacts there is nobody to ask: the person is held, never sent unchecked.
  const first = !known
    ? uncheckedStep(message)
    : known.id === null
      ? nobodyStep()
      : await consentStep(ctx, person, message, kind);
  const [spam, postal] = shared.about;
  const fatigue = () =>
    marketingEmail(message, kind)
      ? fatigueStep(ctx, shared.accountId, person, shared.limit, at, shared.ref)
      : null;
  const next: (() => Step | null | Promise<Step | null>)[] = [
    fatigue,
    () => contentStep(message, loopbackAllowed(ctx.app.env)),
    () => spam ?? null,
    () => postal ?? null,
    () => quietStep(known ?? NOBODY, kind, at),
  ];
  let going = keep(first);
  for (const run of going ? next : []) {
    const one = await run();
    if (one) going = keep(one);
    if (!going) break;
  }
  // A decision is kept for a person this workspace has, or whom nothing could be checked about. An ID
  // `contacts` does not know is answered (skip) but never written down: it may be another workspace's.
  return { steps, known: known ?? NOBODY, kept: known?.id !== null };
}

/** The check that decided a person's result: the first that did not say send, else the last. */
const decidingStep = (steps: readonly Step[]) =>
  steps.find((one) => one.result !== 'send') ?? (steps[steps.length - 1] as Step);

/**
 * Every send passes here. For each person it says send, skip or hold, with the reason, and keeps
 * each check's decision under the message's reference. `cost: false` leaves the cost check out: an update's
 * money was held whole when she approved it (C-015), so each person's own check asks nothing of the balance.
 */
export async function gate(ctx: Ctx, body: Body, options: { cost?: boolean } = {}) {
  const accountId = callerAccountId(ctx);
  if (!accountId) throw forbidden();
  const { people, at, message } = body;
  const when = at ? new Date(at) : new Date();
  const { kind, disguised } = kindOf(message);
  const counts: Record<Result, number> = { send: 0, skip: 0, hold: 0 };
  const rows = [];
  const checked = [];
  // The postal address ends every email, so it is read once and handed back for the footer.
  const postalAddress = await savedAddress(ctx, accountId);
  const marketing = marketingEmail(message, kind);
  const shared: Shared = {
    accountId,
    ref: message.ref,
    limit: marketing ? await weeklyLimitOf(ctx, accountId, body.weeklyLimit) : DEFAULT_LIMIT,
    about: marketing ? [spamStep(message), postalStep(postalAddress)] : [],
  };
  for (const person of people)
    checked.push({ person, ...(await stepsFor(ctx, person, message, when, shared)) });
  const sendableBeforeDaily = checked.filter((one) => decidingStep(one.steps).result === 'send');
  // A new workspace's daily limit (C-096): marketing email past it waits, in order, until there is room.
  const room =
    sendableBeforeDaily.length && marketingEmail(message, kind)
      ? await roomToday(
          ctx,
          accountId,
          sendableBeforeDaily.map((one) => one.person),
          message.ref,
          when,
        )
      : null;
  if (room) for (const one of sendableBeforeDaily.slice(room.room)) one.steps.push(dailyStep(room));
  // The cost is one for the whole message, so it is checked once, for everyone still to be sent to, and
  // a message that costs more than the balance holds all of them: it is never part-sent.
  const sendable = checked.filter((one) => decidingStep(one.steps).result === 'send');
  const priced =
    sendable.length && options.cost !== false
      ? await costOf(ctx, message, sendable.length, { hold: body.hold, toSelf: body.toSelf })
      : null;
  if (priced) for (const one of sendable) one.steps.push(priced.step);
  for (const { person, steps, known, kept } of checked) {
    const deciding = decidingStep(steps);
    counts[deciding.result] += 1;
    for (const one of kept ? steps : []) keepDecision(ctx, accountId, message.ref, person, one);
    rows.push({
      person,
      result: deciding.result,
      check: deciding.check,
      reason: deciding.reason,
      text: ctx.t(reasonKey(deciding.reason), deciding.detail),
      until: deciding.until?.toISOString() ?? null,
      zone: known.zone,
      checks: steps.map((one) => ({
        check: one.check,
        result: one.result,
        reason: one.reason,
        text: ctx.t(reasonKey(one.reason), one.detail),
      })),
    });
  }
  await ctx.em.flush();
  const cost = priced
    ? { ...priced.cost, text: ctx.t(reasonKey(priced.step.reason), priced.step.detail) }
    : null;
  return { kind, postalAddress, treatedAsMarketing: disguised, ...counts, people: rows, cost };
}

/** Permission is scoped to one requested confirmation or one confirmed invitation. */
export async function gateWaitlist(
  ctx: Ctx,
  accountId: string,
  ref: string,
  kind: 'confirmation' | 'invite',
  rows: WaitlistEntry[],
) {
  if (callerAccountId(ctx) !== accountId || (await isPaused(ctx, accountId))) return false;
  const allowed = rows.every(
    (row) =>
      row.accountId === accountId &&
      (kind === 'confirmation'
        ? row.mailPending
        : row.confirmedAt && row.inviteBatch && !row.invitedAt),
  );
  if (!allowed) return false;
  const priced = await costOf(ctx, { channel: 'email', ref }, rows.length, {
    hold: true,
    toSelf: false,
  });
  if (!priced.cost.metered || priced.step.result !== 'send') return false;
  for (const row of rows) {
    keepDecision(ctx, accountId, ref, row.id, {
      check: 'consent',
      result: 'send',
      reason: 'consentAgreed',
      detail: { channel: 'email', scope: 'waitlist', kind },
    });
    keepDecision(ctx, accountId, ref, row.id, priced.step);
  }
  await ctx.em.flush();
  return true;
}
