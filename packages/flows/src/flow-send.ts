import type { z } from 'zod';
import type { sendSettings } from './flow-contract.ts';
import { deliver } from './flow-deliver.ts';
import { gateDetail } from './flow-detail.ts';
import { lineFor } from './flow-line.ts';
import { withFooter } from './flow-link.ts';
import { type StepKind, skippedFor, want } from './flow-step.ts';
import { contentFor, isContent } from './flow-template.ts';
import { gate } from './gate.ts';
import { frameFor, frameText } from './look-frame.ts';
import { kindOf } from './message.ts';
import { nudgeRun } from './nudge-run.ts';
import { isPaused, isStopped } from './pause.ts';
import { consentStep } from './steps.ts';
import { sendUpdateStep } from './update-send.ts';
import { PAUSE_RECHECK_MINUTES } from './update-vocabulary.ts';
import { welcomeLine, welcomeLook } from './welcome-look.ts';

/** The part of `contacts.find`'s answer a send needs. */
interface Found {
  id: string | null;
  name: string | null;
  email: string | null;
  phone: string | null;
}

/** What a send step sends, to whom, on which line. */
type Settings = z.infer<typeof sendSettings>;

/**
 * A send step. Its words are its own or a template's (a variable with no value holds it and says which).
 * The message passes the gate (`flows.gate_check`) first, with its cost held; an email carries the link at
 * its foot (unsubscribe for marketing, preferences for a receipt, a code or a reset); only a `send` goes
 * out, through `channels` by key, and then its cost is settled. An email's words end with the signature of the
 * line it goes from and the business's postal address before that link (C-088). A skip is said (and the run goes on), a hold
 * for quiet hours waits for the next 8 am and asks again, and any other hold stops the run for a person to
 * fix. Without `contacts` or `channels` the step is skipped and the run says so. It is idempotent: the
 * message's reference is the run and the step, so a retry never sends twice.
 */
export const sendStep: StepKind = async (given) => {
  const { ctx, accountId, run, step, now } = given;
  // An update's send step goes to each person on its own terms: its copies, its line and its undo (C-015).
  if ('update' in step.settings) return sendUpdateStep(given);
  const s = step.settings as Settings;
  if (run.subjectKind !== 'contact') return { do: 'next', result: 'skipped', reason: 'noPerson' };
  const found = await want<Found>(ctx, 'contacts.find', { query: { id: run.subjectId } });
  if ('missing' in found) return skippedFor(found.missing);
  const person = found.done.id;
  if (!person) return { do: 'next', result: 'skipped', reason: 'noPerson' };
  const nudge = nudgeRun(run);
  if (run.data.welcome === 'yes' || (nudge && s.topic === 'offers')) {
    const consent = await consentStep(
      ctx,
      person,
      { channel: 'email', topic: 'updates', transactional: false, body: '' },
      'marketing',
    );
    if (consent.result === 'skip')
      return {
        do: 'next',
        reason: 'gateSkipped',
        result: 'skipped',
        detail: { why: consent.reason },
      };
  }
  const content = await contentFor(ctx, accountId, run, s, found.done);
  if (!isContent(content)) return content;
  const to = content.channel === 'email' ? found.done.email : found.done.phone;
  if (!to) return { do: 'next', result: 'skipped', reason: 'noAddress' };
  // While sending is paused for bounces or spam marks (C-016) marketing email waits, and never goes to an address
  // that bounced or marked an email as spam; a receipt, a sign-in code or a reset still goes.
  const marketing = kindOf({ ...content, contentType: s.contentType }).kind === 'marketing';
  if (content.channel === 'email' && marketing) {
    if (await isPaused(ctx, accountId)) {
      return { do: 'wait', until: new Date(now.getTime() + PAUSE_RECHECK_MINUTES * 60_000) };
    }
    if (await isStopped(ctx, accountId, person)) {
      return { do: 'next', result: 'skipped', reason: 'suppressed' };
    }
  }
  // Found before the gate, so a workspace with no line holds nothing and is told so.
  const line =
    run.data.welcome === 'yes'
      ? await welcomeLine(ctx, accountId)
      : await lineFor(ctx, content.channel, content.lineId);
  if ('missing' in line) return skippedFor(line.missing);
  if (!line.done) {
    return {
      do: 'next',
      result: 'skipped',
      reason: 'noLine',
      detail: { channel: content.channel },
    };
  }

  const ref = `flow-run-${run.id}-${step.position}`;
  // An email ends with its signature and the postal address (C-088); a text has no frame, only its STOP line.
  const frame = content.channel === 'email' ? await frameFor(ctx, accountId, line.done) : null;
  const look =
    frame && run.data.welcome === 'yes'
      ? await welcomeLook(ctx, accountId, line.done, frame)
      : null;
  const framed = frame ? frameText(content.body, look?.frame ?? frame) : content.body;
  // The owner's own link in the step wins; otherwise `contacts` makes this person's.
  const mail = s.unsubscribeLink
    ? { body: framed, unsubscribeLink: s.unsubscribeLink }
    : await withFooter(ctx, person, ref, {
        channel: content.channel,
        transactional: content.transactional,
        contentType: s.contentType,
        body: framed,
        topic: s.topic,
      });
  const checked = await gate(ctx, {
    message: {
      ref,
      channel: content.channel,
      transactional: content.transactional,
      subject: content.subject,
      body: mail.body,
      ...(s.topic ? { topic: s.topic } : {}),
      ...(s.contentType ? { contentType: s.contentType } : {}),
      ...(mail.unsubscribeLink ? { unsubscribeLink: mail.unsubscribeLink } : {}),
    },
    people: [person],
    at: now.toISOString(),
    hold: true,
    toSelf: false,
  });
  // One person was asked about, so one answer comes back.
  const said = checked.people[0] as (typeof checked.people)[number];
  if (said.result === 'skip') {
    const detail = await gateDetail(ctx, accountId, ref, person, said.reason);
    return { do: 'next', result: 'skipped', reason: 'gateSkipped', detail };
  }
  if (said.result === 'hold') {
    if (said.until) return { do: 'wait', until: new Date(said.until), why: said.reason };
    if ((nudge || run.data.welcome === 'yes') && ['costZero', 'costShort'].includes(said.reason)) {
      return { do: 'wait', until: new Date(now.getTime() + 60_000), why: said.reason };
    }
    const detail = await gateDetail(ctx, accountId, ref, person, said.reason);
    return { do: 'hold', reason: 'gateHeld', detail };
  }

  // When nothing could go, the held cost is given back and the step says which package was not there.
  const sent = await deliver(
    ctx,
    accountId,
    ref,
    {
      lineId: line.done,
      to,
      subject: content.subject,
      body: mail.body,
      personId: person,
      ...(look ? { layoutStyle: look.style } : {}),
      // Every email its own reference (C-142), the same on every try: the mail service's key comes from
      // it, so two emails in one job are never taken for one, and a retry never sends twice.
      deliveryRef: ref,
      // The mailbox's own Unsubscribe button (C-139): marketing mail only.
      ...('oneClick' in mail && mail.oneClick ? { unsubscribe: mail.oneClick } : {}),
    },
    [person],
  );
  if ('missing' in sent) return skippedFor(sent.missing);
  // Refused for good (someone's own address, in a run her product started): said, and the run goes on.
  if ('refused' in sent) {
    return { do: 'next', result: 'skipped', reason: 'refused', detail: { refusal: sent.refused } };
  }
  return {
    do: 'next',
    result: 'done',
    reason: 'sent',
    ...(sent.messageId ? { detail: { message: sent.messageId } } : {}),
    ...(content.template ? { template: content.template } : {}),
  };
};
