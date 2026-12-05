import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { atLimitAmong, postalStep, savedAddress, spamStep } from './checks.ts';
import { costOf } from './cost.ts';
import { withFooter } from './flow-link.ts';
import { loopbackAllowed } from './message.ts';
import { pausedViewOf } from './results-views.ts';
import { contentStep, type Step, step } from './steps.ts';
import { type Counted, countAudience } from './update-audience.ts';
import type { cardCheck, getUpdateCard } from './update-contract.ts';
import type { UpdateRow } from './update-entity.ts';
import { chargedOf } from './update-status.ts';
import { audienceOf } from './update-views.ts';
import { TOO_MANY_SHARE } from './update-vocabulary.ts';
import { reasonKey } from './vocabulary.ts';
import { weeklyLimitOf } from './weekly-limit.ts';

type Card = z.infer<typeof getUpdateCard.response>;
type CardCheck = z.infer<typeof cardCheck>;

/** What the gate's own check says, as a line on the card: it stops the send when the gate would hold it. */
function ofStep(
  ctx: Ctx,
  check: CardCheck['check'],
  one: Step,
  found: CardCheck['found'] = [],
): CardCheck {
  return {
    check,
    status: one.result === 'send' ? 'pass' : 'blocked',
    text: ctx.t(reasonKey(one.reason), one.detail),
    found,
  };
}

/** What the spam check found, by name: `subject`, `words` and `links`. */
const foundIn = (one: Step): CardCheck['found'] =>
  (['subject', 'words', 'links'] as const).filter((name) => one.detail[name] === 'yes');

/**
 * The cost as the card says it: the look's before she approves; after it the money is held, so nothing is short;
 * once sent, what was taken.
 */
async function costNow(ctx: Ctx, update: UpdateRow, look: Card['cost']): Promise<Card['cost']> {
  if (update.status === 'sent') {
    return { ...look, atMostCents: await chargedOf(ctx, update), shortCents: 0 };
  }
  return update.status === 'scheduled' ? { ...look, shortCents: 0 } : look;
}

/**
 * Look at an update before it goes (C-014): who it reaches, each check the gate runs for it and what it costs,
 * the way the gate would say them if it were sent now. It runs the gate's own steps (the same functions, so the
 * same verdicts and sentences) but not `gate_check` itself: that asks `contacts` twice for each person and keeps a
 * row for every check, and a look should do neither. Who agreed is `contacts`' own answer (the audience asked
 * with the topic), the weekly limit is counted for them all in one question, and the cost is asked of `reach`
 * with nothing held. A look takes nothing and keeps nothing; approving it holds the cost (`update-approve.ts`).
 * Once it is approved the money is held already, so the card no longer measures it against the balance, and
 * once it is sent it says what was taken. `asked` is for a caller that has just asked `contacts` who it reaches.
 */
export async function cardOf(
  ctx: Ctx,
  update: UpdateRow,
  now = new Date(),
  asked?: Counted,
): Promise<Card> {
  const counted =
    asked ?? (await countAudience(ctx, (await audienceOf(ctx, update)).filter, update.topic));
  const ref = `update:${update.id}:look`;
  const unagreed = Math.max(0, counted.total - counted.agreed);
  const tooMany = counted.total > 0 && unagreed / counted.total > TOO_MANY_SHARE;
  const limit = await weeklyLimitOf(ctx, update.accountId);
  const fatigued = await atLimitAmong(
    ctx,
    update.accountId,
    counted.people.map((one) => one.id),
    limit,
    now,
    ref,
  );
  const reach = tooMany ? 0 : Math.max(0, counted.agreed - fatigued);

  // The email as it would go: its words, and the link at its foot made for the first person it reaches.
  const first = counted.people[0];
  const mail = {
    channel: update.channel,
    transactional: false,
    contentType: 'update' as const,
    body: update.body,
  };
  const footed = first ? await withFooter(ctx, first.id, ref, mail) : { body: update.body };
  const message = { ref, ...mail, ...footed, topic: update.topic, subject: update.subject };
  const spam = spamStep(message);
  // Nobody to send to is nobody missing a link.
  const content = first
    ? contentStep(message, loopbackAllowed(ctx.app.env))
    : step('content', 'send', 'contentUnsubscribe');
  const address = await savedAddress(ctx, update.accountId);
  const postal = postalStep(address);

  const priced = await costOf(ctx, message, reach, { hold: false, toSelf: false });
  const text = ctx.t(reasonKey(priced.step.reason), priced.step.detail);
  const cost = await costNow(ctx, update, { ...priced.cost, text });
  const checks: CardCheck[] = [
    { check: 'consent', status: tooMany ? 'blocked' : 'pass', text: null, found: [] },
    { check: 'quiet-hours', status: 'pass', text: null, found: [] },
    { check: 'fatigue', status: fatigued > 0 ? 'warning' : 'pass', text: null, found: [] },
    ofStep(ctx, 'spam', spam, foundIn(spam)),
    ofStep(ctx, 'content', content),
    ofStep(ctx, 'postal', postal),
  ];
  // Sending paused for bounces or spam marks (C-016) stops it as a check of its own, with the reason.
  const paused = await pausedViewOf(ctx, update.accountId);
  return {
    total: counted.total,
    agreed: counted.agreed,
    fatigued,
    limit,
    reach,
    tooMany,
    share: TOO_MANY_SHARE,
    checks,
    cost,
    address,
    paused,
    ready:
      reach > 0 &&
      cost.shortCents === 0 &&
      !paused &&
      !checks.some((one) => one.status === 'blocked'),
  };
}
