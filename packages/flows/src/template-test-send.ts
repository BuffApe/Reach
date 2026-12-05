import { randomUUID } from 'node:crypto';
import { findPeople } from '@buffcore/modules/identity';
import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { spamStep } from './checks.ts';
import { costOf } from './cost.ts';
import { GateDecisionEntity } from './entity.ts';
import { businessName } from './flow-business.ts';
import { deliver } from './flow-deliver.ts';
import { lineFor } from './flow-line.ts';
import { frameFor, frameText } from './look-frame.ts';
import { kindOf } from './message.ts';
import type { Step } from './steps.ts';
import type { testSendTemplate } from './template-contract.ts';
import type { Template, TemplateVersion } from './template-entity.ts';
import { fill, sampleKnown } from './template-page.ts';
import { reasonKey } from './vocabulary.ts';

type Body = z.infer<typeof testSendTemplate.body>;

/** What a test send answers: it went, or a check said wait and why. */
interface Tested {
  status: 'sent' | 'held';
  to: string;
  text: string;
}

/**
 * The caller's own address: the only place a test ever goes, never taken from a request. The route is the
 * member's own (closed to machines), so the caller is a signed-in person with an address.
 */
async function ownAddress(ctx: Ctx, person: string): Promise<string> {
  const [found] = await findPeople(ctx.em, [person]);
  return (found as NonNullable<typeof found>).email;
}

/**
 * Send a template, filled with a made-up person and event, to the member's own address (a test
 * from a member's own session). The cost check and the spam signals of the gate apply as to any send, the
 * first sends to her own address are free, and a check that says wait answers `held` with why. The
 * consent, quiet hours and postal address of the gate are about her people, so they do not apply to
 * her own address. A variable with no value and no word to use is shown as written, so she sees what
 * would hold a real send.
 */
export async function testSend(
  ctx: Ctx,
  accountId: string,
  template: Template,
  current: TemplateVersion,
  given: Body,
): Promise<Tested> {
  const person = (ctx.actor as NonNullable<Ctx['actor']>).id;
  const to = await ownAddress(ctx, person);
  const held = (text: string): Tested => ({ status: 'held', to, text });
  // A test text would go to her phone, which Reach has no number for; only an email is tested.
  if (template.channel !== 'email') return held(ctx.t('flows.template.test.text'));
  const known = sampleKnown((await businessName(ctx)) ?? undefined);
  const fallbacks = given.fallbacks ?? current.fallbacks;
  const words = {
    subject: fill(given.subject ?? current.subject, known, fallbacks),
    body: fill(given.body ?? current.body, known, fallbacks),
  };
  const message = {
    ref: `template-test-${template.id}-${randomUUID()}`,
    channel: template.channel,
    transactional: template.purpose === 'transactional',
    ...words,
  };
  const says = (one: Step) => ctx.t(reasonKey(one.reason), one.detail);
  if (kindOf(message).kind === 'marketing') {
    const spam = spamStep(message);
    if (spam.result !== 'send') return held(says(spam));
  }
  const line = await lineFor(ctx, template.channel, template.lineId);
  if ('missing' in line) return held(ctx.t('flows.template.test.noChannels'));
  if (!line.done) return held(ctx.t('flows.template.test.noLine'));

  // The cost is held first, as for any send, and settled once it has gone (or given back).
  const priced = await costOf(ctx, message, 1, { hold: true, toSelf: true });
  ctx.em.create(GateDecisionEntity, {
    accountId,
    messageRef: message.ref,
    contactId: person,
    checkName: priced.step.check,
    result: priced.step.result,
    reason: priced.step.reason,
    detail: priced.step.detail,
    at: new Date(),
  });
  await ctx.em.flush();
  if (priced.step.result !== 'send') return held(says(priced.step));

  const subject = ctx.t('flows.template.test.subject', { subject: words.subject });
  const sent = await deliver(
    ctx,
    accountId,
    message.ref,
    // Her own test ends as the real email does, with its signature and her postal address (C-088).
    {
      lineId: line.done,
      to,
      subject,
      body: frameText(words.body, await frameFor(ctx, accountId, line.done)),
    },
    [person],
  );
  if ('missing' in sent) return held(ctx.t('flows.template.test.noChannels'));
  if ('refused' in sent) return held(ctx.t('flows.run.reason.refused', { refusal: sent.refused }));
  return { status: 'sent', to, text: '' };
}
