import type { Ctx } from '@buffcore/server';
import { businessName } from './flow-business.ts';
import { want } from './flow-step.ts';
import { kindOf } from './message.ts';
import type { Channel, ContentType } from './vocabulary.ts';

/**
 * The link at the foot of an email, which the person opens to choose what they get or to stop: made by
 * `contacts` for this one person and this one message, and made whole with the app's own address. A
 * marketing email says "unsubscribe" and must carry it; a transactional one (a receipt, a sign-in code,
 * a password reset) carries a link to their preferences instead, and no unsubscribe. A text has no link: its
 * STOP line is the owner's own. None when `contacts` cannot make one, and then a marketing email is held by
 * the gate for lacking it, as before. A marketing email also gets its one-click address (C-139, RFC 8058),
 * on the API, which takes the person off its `topic` (or off email when it has none) for the mailbox's own
 * Unsubscribe button; a transactional one gets none.
 */
export async function withFooter(
  ctx: Ctx,
  person: string,
  ref: string,
  mail: {
    channel: Channel;
    transactional: boolean;
    contentType: ContentType | undefined;
    body: string;
    topic?: string | null | undefined;
  },
): Promise<{ body: string; unsubscribeLink?: string; oneClick?: string }> {
  if (mail.channel !== 'email') return { body: mail.body };
  const made = await want<{ path: string; oneClickPath?: string }>(
    ctx,
    'contacts.preference_link',
    {
      body: {
        id: person,
        business: (await businessName(ctx)) ?? ctx.t('flows.send.business'),
        message: ref,
        ...(mail.topic ? { topic: mail.topic } : {}),
      },
    },
  );
  if ('missing' in made) return { body: mail.body };
  const link = new URL(made.done.path, ctx.app.env.APE_APP_URL).toString();
  // A transactional message marked as being about a marketing thing is marketing, and says unsubscribe.
  const { kind } = kindOf({
    channel: mail.channel,
    transactional: mail.transactional,
    contentType: mail.contentType,
    body: mail.body,
  });
  const line = ctx.t(
    kind === 'marketing' ? 'flows.send.footer.unsubscribe' : 'flows.send.footer.preferences',
    { link },
  );
  const oneClick =
    kind === 'marketing' && made.done.oneClickPath
      ? new URL(made.done.oneClickPath, ctx.app.env.APE_API_URL).toString()
      : undefined;
  return {
    body: `${mail.body}\n\n${line}`,
    unsubscribeLink: link,
    ...(oneClick ? { oneClick } : {}),
  };
}
