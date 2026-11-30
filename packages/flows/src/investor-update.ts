import { createHash } from 'node:crypto';
import { AppError, type Ctx, forbidden } from '@buffcore/server';
import { spamStep } from './checks.ts';
import { costOf } from './cost.ts';
import { UpdateDeliveryEntity } from './delivery-entity.ts';
import { want } from './flow-step.ts';
import { investorPeople, investorSender, quietFor } from './investor-people.ts';
import { lockOnce } from './once-lock.ts';
import type { InvestorEdition, InvestorNumbers } from './once-vocabulary.ts';
import { isPaused } from './pause.ts';
import { businessOf } from './playbook-read.ts';
import { holdWhole, putOn } from './update-approve.ts';
import { UpdateEntity, type UpdateRow } from './update-entity.ts';
import { syncFlow } from './update-flow.ts';
import { chargedOf } from './update-status.ts';
import { nameOf } from './update-views.ts';

const blocked = (suffix: string) =>
  new AppError({ code: 'conflict', status: 409, messageKey: `flows.once.errors.${suffix}` });

const isSpam = (subject: string, body: string) =>
  spamStep({ channel: 'email', transactional: false, subject, body }).result !== 'send';

function editionWords(
  ctx: Ctx,
  business: string,
  month: string,
  numbers: InvestorNumbers | null,
  previous: UpdateRow | undefined,
) {
  const label = new Intl.DateTimeFormat(ctx.locale, { month: 'long', timeZone: 'UTC' }).format(
    new Date(`${month}-01T00:00:00Z`),
  );
  const paying = new Intl.NumberFormat(ctx.locale);
  const money = new Intl.NumberFormat(ctx.locale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  });
  const lead = numbers
    ? ctx.t('flows.once.investor.lead', {
        month: label,
        paying: paying.format(numbers.paying),
        revenue: money.format(numbers.revenueCents / 100),
      })
    : '';
  const last = previous?.body;
  const oldLead = previous?.investor?.lead;
  const main = last
    ? oldLead && last.startsWith(oldLead)
      ? last.slice(oldLead.length).trimStart()
      : last
    : ctx.t('flows.once.investor.body');
  return {
    subject: ctx.t('flows.once.investor.subject', { business, month: label }),
    body: [lead, main].filter(Boolean).join('\n\n'),
    lead,
  };
}

async function editions(ctx: Ctx, accountId: string, month: string) {
  const rows = await ctx.em.find(
    UpdateEntity,
    { accountId, investor: { $ne: null } },
    {
      orderBy: { createdAt: 'desc', id: 'desc' },
    },
  );
  return {
    current: rows.find((one) => one.investor?.month === month),
    previous: rows.find((one) => one.investor && one.investor.month < month && one.investor.sentAt),
  };
}

async function keptView(
  ctx: Ctx,
  update: UpdateRow,
  kept: InvestorEdition,
  previous: UpdateRow | undefined,
  name: string | null,
) {
  const copies = await ctx.em.find(UpdateDeliveryEntity, {
    accountId: update.accountId,
    updateId: update.id,
    status: 'sent',
  });
  const sent = new Set(copies.map((copy) => copy.contactId));
  return {
    key: kept.key,
    subject: update.subject,
    body: update.body,
    from: kept.from,
    people: update.status === 'sent' ? kept.people.filter((one) => sent.has(one.id)) : kept.people,
    numbers: kept.numbers,
    previous: previous?.investor?.numbers ?? null,
    owner: name,
    canSend: false,
    block: update.status === 'sent' ? (kept.sentAt ? null : 'failed') : 'sending',
    atMostCents: kept.atMostCents,
    balanceCents: kept.balanceCents,
    sent: kept.sentAt ? { at: kept.sentAt, cents: await chargedOf(ctx, update) } : null,
  };
}

async function preview(ctx: Ctx, accountId: string) {
  const now = new Date();
  const month = now.toISOString().slice(0, 7);
  const [sender, { current, previous }] = await Promise.all([
    investorSender(ctx, accountId),
    editions(ctx, accountId, month),
  ]);
  if (current?.investor) {
    return { view: await keptView(ctx, current, current.investor, previous, sender.name), current };
  }
  const [asked, people, business, paused] = await Promise.all([
    want<{ numbers: InvestorNumbers | null }>(ctx, 'contacts.get_stripe_numbers', {
      query: { month },
    }),
    investorPeople(ctx, accountId),
    businessOf(ctx),
    isPaused(ctx, accountId),
  ]);
  const numbers = 'done' in asked ? asked.done.numbers : null;
  const words = editionWords(ctx, business, month, numbers, previous);
  const recipients = people.map((one) => ({ id: one.id, name: nameOf(one), email: one.email }));
  const { step, cost } = await costOf(
    ctx,
    { ref: `investor:${month}`, channel: 'email' },
    recipients.length,
    { hold: false, toSelf: false },
  );
  const key = createHash('sha256')
    .update(
      JSON.stringify([
        accountId,
        month,
        numbers,
        words.subject,
        cost.atMostCents,
        sender.line?.id,
        sender.line?.address,
        recipients,
      ]),
    )
    .digest('hex');
  const block = !people.length
    ? 'nobody'
    : paused
      ? 'paused'
      : !sender.line
        ? 'line'
        : !numbers
          ? 'stripe'
          : quietFor(people, now)
            ? 'quiet'
            : step.result !== 'send'
              ? 'short'
              : null;
  return {
    view: {
      key,
      subject: words.subject,
      body: words.body,
      from: sender.line?.address ?? null,
      people: recipients,
      numbers,
      previous: previous?.investor?.numbers ?? null,
      owner: sender.name,
      canSend: Boolean(sender.id && sender.id === ctx.actor?.id),
      block,
      atMostCents: cost.atMostCents,
      balanceCents: cost.balanceCents,
      sent: null,
    },
    month,
    now,
    sender,
    people,
    lead: words.lead,
  };
}

export const investorView = async (ctx: Ctx, accountId: string) =>
  (await preview(ctx, accountId)).view;

export async function sendInvestor(
  ctx: Ctx,
  accountId: string,
  input: { key: string; body: string },
) {
  return ctx.em.transactional(async (em) => {
    const tx = { ...ctx, em };
    await lockOnce(tx, accountId);
    const reviewed = await preview(tx, accountId);
    const { view } = reviewed;
    if (view.key !== input.key) throw blocked('changed');
    if (reviewed.current) return view;
    if (!view.canSend) throw forbidden({ right: 'flows.send_investor_update' });
    const [first] = view.people;
    if (view.block || !first || !reviewed.sender.line || !view.numbers || !view.from) {
      throw blocked(view.block ?? 'line');
    }
    if (isSpam(view.subject, input.body)) throw blocked('spam');
    const ref = `investor:${view.key}`;
    const update = tx.em.create(UpdateEntity, {
      accountId,
      intent: view.subject,
      subject: view.subject,
      body: input.body,
      lineId: reviewed.sender.line.id,
      channel: 'email',
      topic: '',
      whenKind: 'now',
      status: 'scheduled',
      createdAt: reviewed.now,
      holdRef: ref,
      investor: {
        month: reviewed.month,
        key: view.key,
        lead: reviewed.lead,
        numbers: view.numbers,
        from: view.from,
        people: view.people,
        atMostCents: view.atMostCents,
        balanceCents: view.balanceCents,
      },
    });
    if (!(await holdWhole(tx, update, ref, view.people.length, first.id, reviewed.now)))
      throw blocked('short');
    await syncFlow(tx, update, reviewed.now);
    await em.flush();
    await putOn(tx, update, reviewed, ref, 'now', reviewed.now);
    await em.flush();
    return { ...view, body: input.body, block: 'sending', canSend: false };
  });
}
