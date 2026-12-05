import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import { findPeople, type PersonRow } from '@buffcore/modules/identity';
import {
  AppError,
  // BuffCore's call to another package's action by key. Not a React hook, whatever its name says:
  // it is called in a loop and after early returns here, which Biome's hook rule reads as misuse.
  useAction as askPackage,
  type Ctx,
  flushOrConflict,
  forbidden,
  notFound,
  settingsOf,
} from '@buffcore/server';
import { z } from 'zod';
import { FirstEmailEntity } from './entity.ts';
import { recordFree } from './ledger.ts';
import { linesOf } from './lines.ts';
import type { WelcomeEmail, WelcomeInput } from './purpose.ts';
import { addressName, numbered } from './shared-name.ts';
import { profileOf, scrub } from './site.ts';

/** The line under every email Reach sends in the free hosted version (Q12): always on, version one. */
export const FOOTER = 'Sent with BuffApe Reach';

/** What the first email to herself costs, in cents (Q1): nothing, and it draws on no balance. */
export const FIRST_SEND_COST_CENTS = 0;

/** Development's shared domain when the host set none (C-139); production refuses to start without one. */
export const DEV_SHARED_DOMAIN = 'mail.reach.example';

/** What the host sets for Reach (`settings.reach` in its composition). */
export interface Settings {
  /** The shared Reach domain mail goes from until a business has its own (Q7); none in development. */
  sharedDomain?: string;
  /** Whether every email carries "Sent with BuffApe Reach" (C-139): on unless a host turns it off. */
  footer: boolean;
  /** Where a workspace writes to Reach's team (C-130): "Write to us" opens a mail to it. */
  supportEmail: string;
}

/** The host's mail settings as the console shows them: the shared domain, and whether it is development's own. */
export function hostMail(ctx: Ctx) {
  const { sharedDomain, footer } = settingsOf<Settings>(ctx.app, 'reach');
  return {
    footer,
    sharedDomain: (sharedDomain ?? DEV_SHARED_DOMAIN).toLowerCase(),
    ...(sharedDomain ? {} : { devDefault: true }),
  };
}

export const firstEmailOf = (ctx: Ctx, accountId: string) =>
  ctx.em.findOne(FirstEmailEntity, { accountId });

const messagePage = z.object({
  items: z.array(z.object({ id: z.string(), status: z.string() })),
  nextCursor: z.string().nullable(),
});

/** The status `channels` keeps for one of the workspace's sent messages, or null when it has none. */
async function statusOfMessage(ctx: Ctx, id: string): Promise<string | null> {
  let cursor: string | undefined;
  do {
    const listed = await askPackage(ctx, 'channels.list_messages', {
      query: { limit: 100, direction: 'out', ...(cursor ? { cursor } : {}) },
    });
    if (!('done' in listed)) return null;
    const page = messagePage.parse(listed.done);
    const found = page.items.find((message) => message.id === id);
    if (found) return found.status;
    // Newest first, and IDs grow with time: once one is older than hers, hers is not on a later page.
    if (page.items.some((message) => message.id < id)) return null;
    cursor = page.nextCursor ?? undefined;
  } while (cursor);
  return null;
}

/**
 * Where a sent first email is (C-107): null before it was sent, `delivered` only when its message's
 * row says a provider reported delivery, `sent` for everything else (a send by SMTP, in development,
 * or one no provider has reported on). Never `delivered` for a mail that was only sent.
 */
export async function deliveryOf(
  ctx: Ctx,
  row: { sentAt?: Date | null; messageId?: string | null },
): Promise<'sent' | 'delivered' | null> {
  if (!row.sentAt) return null;
  const status = row.messageId ? await statusOfMessage(ctx, row.messageId) : null;
  return status === 'delivered' ? 'delivered' : 'sent';
}

/** A row as the contract shows it: with its footer, its cost (none), where it goes and where it is. */
export const asFirstEmail = async (
  ctx: Ctx,
  row: { subject: string; draft: string; sentAt?: Date | null; messageId?: string | null },
  to: string,
) => ({
  subject: row.subject,
  draft: row.draft,
  // The line under it, as the host has it (C-139): none on a server that turned it off.
  footer: hostMail(ctx).footer ? FOOTER : '',
  to,
  costCents: FIRST_SEND_COST_CENTS,
  sentAt: row.sentAt?.toISOString() ?? null,
  delivery: await deliveryOf(ctx, row),
});

/** The caller: whose address the first email goes to, and whose name a nameless business borrows. */
async function caller(ctx: Ctx): Promise<PersonRow> {
  if (!ctx.actor) throw forbidden();
  const [person] = await findPeople(ctx.em, [ctx.actor.id]);
  if (!person) throw forbidden();
  return person;
}

/** The caller's own address: the only place the first email ever goes (Q7). Never taken from a request. */
export async function ownAddress(ctx: Ctx): Promise<string> {
  return (await caller(ctx)).email;
}

/** The plain welcome Reach writes itself when the AI has no draft: the profile's own words. */
const plainWelcome = (ctx: Ctx, business: string, line: string): WelcomeEmail => ({
  subject: ctx.t('reach.firstEmail.subject', { business }),
  body: ctx.t('reach.firstEmail.body', { business, line }),
});

/** The AI writes the welcome from what was understood; nothing usable and the plain one is used. */
async function welcome(ctx: Ctx, profile: { businessName: string; line: string; tone: string }) {
  const input: WelcomeInput = {
    businessName: scrub(profile.businessName),
    line: scrub(profile.line),
    tone: scrub(profile.tone),
    language: ctx.locale,
  };
  try {
    const { output, fallbackUsed } = await run<WelcomeEmail>(ctx, {
      purpose: 'reach.welcome_draft',
      input,
    });
    if (!fallbackUsed && output.subject.trim() && output.body.trim()) return output;
  } catch (error) {
    // The AI refused an input it doesn't take, or has no answer at all: the plain welcome.
    if (!(error instanceof AiInputRejected || error instanceof AiUnavailable)) throw error;
  }
  return plainWelcome(ctx, profile.businessName, profile.line);
}

/** The welcome draft for a workspace: the one already written, or a new one from its profile. */
export async function draftFor(ctx: Ctx, accountId: string) {
  const found = await firstEmailOf(ctx, accountId);
  if (found) return found;
  const profile = await profileOf(ctx, accountId);
  if (!profile) throw notFound();
  const written = await welcome(ctx, profile);
  const row = ctx.em.create(FirstEmailEntity, {
    accountId,
    subject: written.subject,
    draft: written.body,
    messageId: null,
    sentAt: null,
  });
  await flushOrConflict(ctx.em);
  return row;
}

const lineAdded = z.object({ line: z.object({ id: z.string() }) });
const messageSent = z.object({ message: z.object({ id: z.string(), status: z.string() }) });

/** Where a workspace writes to Reach's team: the host's setting, never a string in a screen. */
export const supportOf = (ctx: Ctx) => settingsOf<Settings>(ctx.app, 'reach').supportEmail;

const sharedDomainOf = (ctx: Ctx) => hostMail(ctx).sharedDomain;

/**
 * Add the workspace's own address on the shared Reach domain, which every send from it goes from
 * until a business has a domain of its own (Q7). A line's address is unique across workspaces, so
 * each one gets its own name there: the business's name (its site profile), else the founder's own
 * name, else her email's part before the @, with `-2`, `-3` and so on when `channels` says another
 * workspace has it. Never the workspace's public ID: a first address must never look like a bug
 * (LIVE-02).
 */
async function addSharedLine(ctx: Ctx, business: string, person: PersonRow) {
  const name = addressName(business, person);
  for (let n = 1; ; n++) {
    const address = `${numbered(name, n)}@${sharedDomainOf(ctx)}`;
    try {
      const added = await askPackage(ctx, 'channels.add_line', {
        body: { kind: 'email', address, purpose: 'founder' },
      });
      return 'done' in added ? lineAdded.parse(added.done).line.id : null;
    } catch (error) {
      // Taken by another workspace: the next name. Anything else is not ours to hide.
      if (!(error instanceof AppError && error.status === 409)) throw error;
    }
  }
}

/**
 * The workspace's shared line: the one it already has, whatever its name (no address changes under
 * someone who has sent from it), or a new one named after the business. Null without channels.
 */
async function sharedLine(ctx: Ctx, business: string, person: PersonRow): Promise<string | null> {
  const domain = sharedDomainOf(ctx);
  let kept: string | null = null;
  // Newest first, so the last one found is the oldest.
  for await (const line of linesOf(ctx)) {
    if (line.kind === 'email' && line.address.toLowerCase().endsWith(`@${domain}`)) kept = line.id;
  }
  return kept ?? addSharedLine(ctx, business, person);
}

/** A send that did not reach her: a bounce, a complaint, a send held, or no channel to send on. */
const FAILED = new Set(['bounced', 'complained']);

/**
 * Send the welcome email to her own address and nothing else (Q7): from the workspace's address on
 * the shared Reach domain (named after her business), her business's name as the sender's name, her
 * address as the reply address.
 * It draws on no balance (Q1). A send that did not go through leaves the draft as it was, to try again.
 */
export async function sendToSelf(ctx: Ctx, accountId: string) {
  const row = await firstEmailOf(ctx, accountId);
  const profile = await profileOf(ctx, accountId);
  if (!row || !profile) throw notFound();
  const person = await caller(ctx);
  const to = person.email;
  if (row.sentAt) return { sent: true, row, to };

  const lineId = await sharedLine(ctx, profile.businessName, person);
  const answer = lineId
    ? await askPackage(ctx, 'channels.send', {
        body: {
          lineId,
          to,
          subject: row.subject,
          body: row.draft,
          fromName: profile.businessName,
          replyTo: to,
        },
      })
    : null;
  if (!answer || !('done' in answer)) return { sent: false, row, to };
  const { message } = messageSent.parse(answer.done);
  if (FAILED.has(message.status)) return { sent: false, row, to };
  row.messageId = message.id;
  row.sentAt = new Date();
  await flushOrConflict(ctx.em);
  // It cost nothing (Q1), and the balance says so; the next sends to herself are free too.
  await recordFree(ctx, accountId, 'firstEmail', 'first-email');
  return { sent: true, row, to };
}
