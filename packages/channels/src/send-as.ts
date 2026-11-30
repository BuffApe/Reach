import { recordAudit } from '@buffcore/modules/audit';
import { accountMembers, findPeople } from '@buffcore/modules/identity';
import { AppError, type Ctx, forbidden, notFound } from '@buffcore/server';
import type { z } from 'zod';
import { type Line, MessageEntity, type SendAs, SendAsEntity, toGrant } from './entity.ts';
import { lineOf, refuse } from './lines.ts';
import type { grantSendAs } from './send-as-contract.ts';

/** One line of BuffCore's audit for a yes to send as someone: given, used or ended. */
const audit = (ctx: Ctx, what: 'granted' | 'used' | 'ended', lineId: string, detail: object) =>
  recordAudit(ctx, {
    action: `channels.send_as.${what}`,
    objectType: 'channels_line',
    objectId: lineId,
    result: 'ok',
    detail: { ...detail },
  });

/** A person's own address in this account, and theirs: the only one a yes is given on. */
async function ownLine(ctx: Ctx, accountId: string, personId: string, id: string) {
  const line = await lineOf(ctx, accountId, id);
  if (!line.personal) throw refuse('channels.errors.notOwn');
  if (line.ownerId !== personId) throw forbidden();
  return line;
}

const end = (ctx: Ctx, row: SendAs, how: NonNullable<SendAs['endedHow']>, at: Date) => {
  row.endedAt = at;
  row.endedHow = how;
  return audit(ctx, 'ended', row.lineId, { grantId: row.id, memberId: row.memberId, how });
};

/**
 * The yes on a line, newest first, with each one that has run out ended first: by its time (at the
 * moment it came) or because the member has left the team (now). Whoever reads or sends meets the
 * same answer, so a yes is judged on the server's clock, not the app's.
 */
export async function settle(ctx: Ctx, accountId: string, lineId: string, now = new Date()) {
  const rows = await ctx.em.find(
    SendAsEntity,
    { accountId, lineId },
    { orderBy: { startsAt: 'desc', id: 'desc' } },
  );
  const open = rows.filter((row) => row.endedAt === null);
  if (open.length === 0) return rows;
  const members = new Set((await accountMembers(ctx.em, accountId)).map((m) => m.userId));
  for (const row of open) {
    if (!members.has(row.memberId)) await end(ctx, row, 'removed', now);
    else if (row.endsAt && row.endsAt <= now) await end(ctx, row, 'time', row.endsAt);
  }
  await ctx.em.flush();
  return rows;
}

/** Who may send as the owner of this line and who did, as the line's page shows them. */
export async function sendAsOf(ctx: Ctx, accountId: string, lineId: string) {
  await lineOf(ctx, accountId, lineId);
  const grants = await settle(ctx, accountId, lineId);
  const sent = await ctx.em.find(
    MessageEntity,
    { accountId, lineId, direction: 'out', sentBy: { $ne: null } },
    { orderBy: { id: 'desc' }, limit: 100 },
  );
  return {
    grants: grants.map(toGrant),
    uses: sent.map((m) => ({
      id: m.id,
      memberId: m.sentBy as string,
      peer: m.peer,
      subject: m.subject,
      at: m.createdAt.toISOString(),
    })),
  };
}

/** The owner of a personal address lets a member send as them; one that stands for that member ends. */
export async function grantFor(
  ctx: Ctx,
  accountId: string,
  personId: string,
  id: string,
  body: z.infer<typeof grantSendAs.body>,
  now = new Date(),
) {
  const line = await ownLine(ctx, accountId, personId, id);
  if (body.memberId === personId) throw refuse('channels.errors.sendAsSelf');
  const members = await accountMembers(ctx.em, accountId);
  if (!members.some((m) => m.userId === body.memberId)) throw refuse('channels.errors.notMember');
  const until = body.until ? new Date(body.until) : null;
  if (until && until <= now) throw refuse('channels.errors.untilPast');
  for (const row of await settle(ctx, accountId, line.id, now)) {
    if (row.memberId === body.memberId && row.endedAt === null) await end(ctx, row, 'taken', now);
  }
  const row = ctx.em.create(SendAsEntity, {
    accountId,
    lineId: line.id,
    memberId: body.memberId,
    grantedBy: personId,
    startsAt: now,
    endsAt: until,
    endedAt: null,
    endedHow: null,
  });
  await ctx.em.flush();
  await audit(ctx, 'granted', line.id, {
    grantId: row.id,
    memberId: row.memberId,
    until: until?.toISOString() ?? null,
  });
  return toGrant(row);
}

/** The owner takes a yes back: it ends now. One that already ended is left as it ended. */
export async function takeBack(
  ctx: Ctx,
  accountId: string,
  personId: string,
  id: string,
  grantId: string,
  now = new Date(),
) {
  const line = await ownLine(ctx, accountId, personId, id);
  const row = (await settle(ctx, accountId, line.id, now)).find((one) => one.id === grantId);
  if (!row) throw notFound();
  if (row.endedAt === null) {
    await end(ctx, row, 'taken', now);
    await ctx.em.flush();
  }
  return toGrant(row);
}

/**
 * Who is sending on a line, when it is someone's own address and the sender is not its owner: they
 * need a yes that stands now, or nothing goes. Answers the sender and the owner's name (the message
 * goes with it), and records the use; null for anything else, which sends as itself.
 */
export async function sendingAs(
  ctx: Ctx,
  accountId: string,
  line: Line,
  personId: string,
  now = new Date(),
) {
  if (!line.personal || line.ownerId === personId) return null;
  const grant = (await settle(ctx, accountId, line.id, now)).find(
    (row) => row.memberId === personId && row.endedAt === null,
  );
  if (!grant) {
    throw new AppError({
      code: 'forbidden',
      status: 403,
      messageKey: 'channels.errors.sendAsNotAllowed',
    });
  }
  // A personal address always has its owner (the one who made it), so there is one to name.
  const [owner] = await findPeople(ctx.em, [line.ownerId as string]);
  return { grantId: grant.id, name: owner?.name ?? null };
}

/** The use, for BuffCore's audit, once the message is made. */
export const recordUse = (ctx: Ctx, line: Line, personId: string, grantId: string, id: string) =>
  audit(ctx, 'used', line.id, { grantId, memberId: personId, messageId: id });
