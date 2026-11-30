import { uuidv7 } from '@buffcore/db';
import { AppError, type Ctx } from '@buffcore/server';
import { type Line, ownLine } from './flow-line.ts';
import { want } from './flow-step.ts';
import { lockOnce } from './once-lock.ts';
import type { MarketingPlaybook } from './once-vocabulary.ts';
import { businessOf } from './playbook-read.ts';
import { countAudience } from './update-audience.ts';
import { cardOf } from './update-card.ts';
import { UpdateEntity, type UpdateRow } from './update-entity.ts';
import { saveDraft } from './update-start.ts';
import { progressOf, statusOf } from './update-status.ts';
import { DEFAULT_TAG, DEFAULT_TOPIC } from './update-vocabulary.ts';

const filter = { tag: DEFAULT_TAG };
const pending = ['scheduled', 'held', 'retrying', 'sending'] as const;
const recent = { orderBy: { createdAt: 'desc', id: 'desc' } } as const;

async function waiting(ctx: Ctx, accountId: string) {
  return ctx.em.findOne(
    UpdateEntity,
    {
      accountId,
      investor: null,
      status: { $in: [...pending] },
    },
    recent,
  );
}

async function latest(ctx: Ctx, accountId: string, playbook: MarketingPlaybook) {
  return ctx.em.findOne(UpdateEntity, { accountId, playbook }, recent);
}

async function draft(ctx: Ctx, playbook: MarketingPlaybook) {
  const [business, lines, counted] = await Promise.all([
    businessOf(ctx),
    want<{ items: (Line & { personal?: boolean; privateCodes?: boolean })[] }>(
      ctx,
      'channels.list_lines',
      { query: { limit: 100 } },
    ),
    countAudience(ctx, filter, DEFAULT_TOPIC),
  ]);
  const line =
    'done' in lines
      ? lines.done.items.find(
          (one) =>
            one.kind === 'email' &&
            one.status === 'active' &&
            !one.personal &&
            !one.privateCodes &&
            one.capabilities !== 'receive_only',
        )
      : undefined;
  const words = (part: string) => ctx.t(`flows.once.${playbook}.${part}`, { business });
  return {
    intent: words('intent'),
    subject: words('subject'),
    body: words('body'),
    lineId: line?.id ?? null,
    filter,
    counted,
  };
}

export async function previewUpdate(ctx: Ctx, accountId: string, playbook: MarketingPlaybook) {
  const now = new Date();
  const [kept, other, initial, business] = await Promise.all([
    latest(ctx, accountId, playbook),
    waiting(ctx, accountId),
    draft(ctx, playbook),
    businessOf(ctx),
  ]);
  const update: UpdateRow = kept ?? {
    id: uuidv7(),
    accountId,
    intent: initial.intent,
    note: '',
    subject: initial.subject,
    body: initial.body,
    lineId: initial.lineId,
    channel: 'email',
    topic: DEFAULT_TOPIC,
    whenKind: 'later',
    templateId: null,
    flowId: null,
    holdRef: null,
    status: 'draft',
    createdAt: now,
    playbook,
    investor: null,
  };
  const line = update.lineId ? await ownLine(ctx, update.lineId).catch(() => null) : null;
  return {
    subject: update.subject,
    body: update.body,
    from: business,
    address: line?.address ?? null,
    when: update.whenKind,
    topic: update.topic,
    card: await cardOf(ctx, update, now, kept ? undefined : initial.counted),
    started: kept ? { id: kept.id, status: statusOf(kept, await progressOf(ctx, kept)) } : null,
    waiting: other && other.id !== kept?.id ? { id: other.id, subject: other.subject } : null,
  };
}

export async function startFromPlaybook(ctx: Ctx, accountId: string, playbook: MarketingPlaybook) {
  return ctx.em.transactional(async (em) => {
    const tx = { ...ctx, em };
    await lockOnce(tx, accountId);
    const kept = await latest(tx, accountId, playbook);
    if (kept) return { id: kept.id };
    if (await waiting(tx, accountId))
      throw new AppError({
        code: 'conflict',
        status: 409,
        messageKey: 'flows.once.errors.waiting',
      });
    const update = await saveDraft(
      tx,
      accountId,
      {
        ...(await draft(tx, playbook)),
        playbook,
      },
      new Date(),
    );
    return { id: update.id };
  });
}
