import type { Ctx } from '@buffcore/server';
import { spamStep } from './checks.ts';
import type { UpdateDelivery } from './delivery-entity.ts';
import { want } from './flow-step.ts';
import { investorSender } from './investor-people.ts';
import { frameFor, frameText } from './look-frame.ts';
import { quietHours } from './quiet.ts';
import type { Known } from './steps.ts';
import type { UpdateRow } from './update-entity.ts';

export async function investorMail(ctx: Ctx, update: UpdateRow, copy: UpdateDelivery, now: Date) {
  const reviewed = update.investor?.people.find((one) => one.id === copy.contactId);
  if (!reviewed) return null;
  const [found, consent, sender] = await Promise.all([
    want<
      Known & { name: string | null; kind: string | null; held?: boolean; email: string | null }
    >(ctx, 'contacts.find', {
      query: { id: copy.contactId },
    }),
    want<{ state: string }>(ctx, 'contacts.can_send', {
      query: { id: copy.contactId, channel: 'email' },
    }),
    investorSender(ctx, update.accountId),
  ]);
  if (
    'missing' in found ||
    'missing' in consent ||
    consent.done.state === 'stopped' ||
    found.done.held ||
    found.done.id !== copy.contactId ||
    found.done.kind !== 'investor' ||
    found.done.email !== reviewed.email ||
    sender.line?.id !== copy.lineId ||
    sender.line.address !== update.investor?.from ||
    sender.id !== ctx.actor?.id
  )
    return null;
  const until = found.done.zone ? quietHours(found.done.zone.name, now).until : null;
  if (until) return { until };
  const first = found.done.name?.trim().split(/\s+/)[0] || ctx.t('flows.once.investor.firstName');
  const personal = update.body.replaceAll('{first name}', () => first);
  const body = frameText(personal, await frameFor(ctx, update.accountId, copy.lineId));
  if (
    spamStep({ channel: 'email', transactional: false, subject: update.subject, body }).result !==
    'send'
  )
    return null;
  return { to: reviewed.email, body };
}
