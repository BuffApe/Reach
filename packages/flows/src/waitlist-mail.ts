import { lockLiveAccount } from '@buffcore/modules/identity';
import { type Ctx, enqueue, isAppError, type JobDef } from '@buffcore/server';
import { z } from 'zod';
import { costOf, settleSend } from './cost.ts';
import type { Line } from './flow-line.ts';
import { want } from './flow-step.ts';
import { gateWaitlist } from './gate.ts';
import { type Frame, frameFor, frameText } from './look-frame.ts';
import { isPaused } from './pause.ts';
import { type Waitlist, type WaitlistEntry, WaitlistEntryEntity } from './waitlist-entity.ts';
import { INVITE_DAYS, INVITE_MS } from './waitlist-rank.ts';
import {
  activeLine,
  hash,
  lineOfWaitlist,
  linkOf,
  lockedList,
  lockList,
  ownerContext,
  type WaitlistOwnerContext,
} from './waitlist-store.ts';

const MAIL_JOB = 'flows.waitlist_mail';
const RETRY_MS = 5 * 60_000;
const payload = z.object({
  account: z.uuid(),
  id: z.uuid(),
  kind: z.enum(['confirmation', 'invite']),
  version: z.number().int().nonnegative(),
  lineId: z.uuid().optional(),
});
type Mail = z.infer<typeof payload>;
type Kind = Mail['kind'];
const refOf = (mail: Mail) => `waitlist:${mail.kind}:${mail.id}:${mail.version}`;

/** Channels accepts a flow-run reference. Each waitlist delivery gets a stable ID in that shape. */
export function waitlistDeliveryRef(ref: string, entryId: string) {
  const id = hash(`${ref}:${entryId}`).slice(0, 32);
  const run = [
    id.slice(0, 8),
    id.slice(8, 12),
    id.slice(12, 16),
    id.slice(16, 20),
    id.slice(20),
  ].join('-');
  return `flow-run-${run}-0`;
}

export function queueWaitlistMail(ctx: Ctx, mail: Mail, retry = false) {
  return enqueue(ctx, MAIL_JOB, mail, {
    key: `${refOf(mail)}${retry ? `:${Date.now()}` : ''}`,
    ...(retry ? { delay: RETRY_MS } : {}),
  });
}

export async function waitlistLine(ctx: WaitlistOwnerContext, preferred?: string) {
  const input = { query: { limit: 100 } };
  const [found, domains] = await Promise.all([
    want<{ items: (Line & { address: string; personal?: boolean })[] }>(
      ctx,
      'channels.list_lines',
      input,
    ),
    want<{ items: { name: string; status: string }[] }>(ctx, 'channels.list_domains', input),
  ]);
  if (!('done' in found) || !('done' in domains)) return null;
  const ready = new Set(
    domains.done.items.filter((one) => one.status === 'ready').map((one) => one.name),
  );
  const active = found.done.items.filter(
    (line) =>
      line.kind === 'email' &&
      line.status === 'active' &&
      line.capabilities !== 'receive_only' &&
      ready.has(line.address.slice(line.address.lastIndexOf('@') + 1).toLowerCase()) &&
      (!line.personal || line.ownerId === ctx.actor.id),
  );
  if (preferred) return active.find((line) => line.id === preferred) ?? null;
  return active.find((line) => !line.personal) ?? active[0] ?? null;
}

export function waitlistMailWords(
  ctx: Ctx,
  list: Waitlist,
  kind: Kind,
  row?: WaitlistEntry,
  frame?: Frame,
) {
  let link = row
    ? linkOf(
        ctx,
        list,
        kind === 'invite' ? 'invite' : 'key',
        (kind === 'invite' ? row.inviteToken : row.confirmation) as string,
      )
    : ctx.t('flows.waitlist.email.link');
  if (row?.confirmedAt && kind === 'confirmation') link += '&again=1';
  const leave = row
    ? linkOf(ctx, list, 'leave', row.confirmation)
    : ctx.t('flows.waitlist.email.leaveLink');
  const values = { business: list.business, link, leave, days: INVITE_DAYS };
  const words =
    kind === 'invite'
      ? {
          subject: ctx.t('flows.waitlist.invite.subject', values),
          body: ctx.t('flows.waitlist.invite.body', values),
        }
      : {
          subject: ctx.t('flows.waitlist.confirmation.subject'),
          // Greeted by the first name they gave, or by its fallback (C-136).
          body: `${
            row?.firstName
              ? ctx.t('flows.waitlist.confirmation.hello', { name: row.firstName })
              : ctx.t('flows.waitlist.confirmation.helloThere')
          }\n\n${ctx.t('flows.waitlist.confirmation.body', values)}`,
        };
  return frame ? { ...words, body: frameText(words.body, frame) } : words;
}

export const waitlistQuote = (ctx: Ctx, count: number) =>
  costOf(ctx, { channel: 'email', ref: 'waitlist-preview' }, count, { hold: false, toSelf: false });

async function sendOne(
  ctx: Ctx,
  list: Waitlist,
  line: Line,
  row: WaitlistEntry,
  mail: Mail,
  frame: Frame,
) {
  const words = waitlistMailWords(ctx, list, mail.kind, row, frame);
  try {
    const answer = await ctx.em.transactional(async (em) =>
      want<{ message: { id: string } }>({ ...ctx, em }, 'channels.send', {
        body: {
          lineId: line.id,
          to: row.email,
          ...words,
          deliveryRef: waitlistDeliveryRef(refOf(mail), row.id),
        },
      }),
    );
    return 'done' in answer;
  } catch (error) {
    if (isAppError(error) && error.status < 500) return false;
    throw error;
  }
}

async function pendingRows(ctx: Ctx, mail: Mail) {
  return mail.kind === 'confirmation'
    ? ctx.em.find(WaitlistEntryEntity, {
        id: mail.id,
        accountId: mail.account,
        mailVersion: mail.version,
        mailPending: true,
      })
    : ctx.em.find(
        WaitlistEntryEntity,
        { accountId: mail.account, inviteBatch: mail.id, invitedAt: null },
        {
          orderBy: { position: 'asc', id: 'asc' },
        },
      );
}

export async function sendWaitlistMail(ctx: Ctx, given: unknown) {
  const mail = payload.parse(given);
  if (ctx.accountId && ctx.accountId !== mail.account) return;
  if (!(await lockLiveAccount(ctx.em, mail.account))) return;
  await lockList(ctx, mail.account);
  const list = await lockedList(ctx, mail.account);
  if (!list) return;
  const rows = await pendingRows(ctx, mail);
  const [first] = rows;
  if (!first) return;
  const owner = await ownerContext(ctx, mail.account);
  const line = owner && (await waitlistLine(owner, mail.lineId));
  if (!owner || !line || !(await gateWaitlist(owner, mail.account, refOf(mail), mail.kind, rows))) {
    await queueWaitlistMail(ctx, mail, true);
    return;
  }
  const sent: string[] = [];
  const frame = await frameFor(owner, mail.account, line.id);
  for (const row of rows) {
    const localized = { ...owner, locale: row.locale, t: ctx.app.ctx({ locale: row.locale }).t };
    if (
      (sent.length > 0 && (await isPaused(owner, mail.account))) ||
      !(await sendOne(localized, list, line, row, mail, frame))
    )
      break;
    sent.push(row.id);
    if (mail.kind === 'invite') row.invitedAt = new Date();
    else Object.assign(row, { mailPending: false, mailedAt: new Date() });
  }
  if (!(await settleSend(owner, mail.account, refOf(mail), sent)).settled) {
    throw new Error('The waitlist balance could not be settled');
  }
  if (sent.length < rows.length) {
    const next = { ...mail, version: mail.version + 1 };
    if (mail.kind === 'confirmation') first.mailVersion = next.version;
    await queueWaitlistMail(ctx, next, true);
  } else if (mail.kind === 'invite' && !list.capAt250) {
    const line = await lineOfWaitlist(ctx, mail.account);
    if (!activeLine(line).length) list.open = false;
  }
}

export const waitlistMailJob: JobDef = {
  name: MAIL_JOB,
  run: (given, ctx) => sendWaitlistMail(ctx, given),
};
export const inviteExpiry = (date: Date) => new Date(date.getTime() + INVITE_MS);
