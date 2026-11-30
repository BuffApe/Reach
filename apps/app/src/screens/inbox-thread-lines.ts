/**
 * The quiet lines a thread says above its composer, from what the conversation holds: that the
 * person asked us to stop emailing them, what update it answers, who is replying, and the
 * conversation it began as a forward of.
 */
import type { RouteOutput } from '@buffcore/contracts';
import type { T } from '@buffcore/i18n';
import type { getThread } from '../../../../packages/conversations/src/contract.ts';
import type { Member } from './inbox-data.ts';
import { faceOfMember } from './inbox-entries.ts';
import type { ThreadViewProps } from './thread-view-types.ts';

/** What the lines are made from. */
export interface ThreadLinesWork {
  t: T;
  locale: string;
  /** The person asked us to stop emailing them, and when (their email consent's moment). */
  stopped: boolean;
  stoppedAt: string | null | undefined;
  /** They agreed to texts: the line offers answering there instead. */
  agreedText: boolean;
  /** The update this conversation answers, by name. */
  answers: { subject: string } | null | undefined;
  /** The teammate with a draft open here. */
  replying: Member | undefined;
  /** The conversation this one began as a forward of, and what was read of it. */
  forwardedFrom: string | null | undefined;
  first: RouteOutput<typeof getThread> | undefined;
}

export function linesOf(
  w: ThreadLinesWork,
): Pick<ThreadViewProps, 'optOut' | 'replyingTo' | 'replying' | 'forwardedFrom'> {
  return {
    optOut: w.stopped
      ? {
          on: w.stoppedAt
            ? new Intl.DateTimeFormat(w.locale, { dateStyle: 'medium' }).format(
                Date.parse(w.stoppedAt),
              )
            : '',
          agreed: w.agreedText ? w.t('app.channel.text') : undefined,
        }
      : undefined,
    // "Replying to: CSV export update", when a reply linked it to an update (C-023).
    ...(w.answers ? { replyingTo: w.answers.subject } : {}),
    // "Maya is replying": another member has a draft open here (C-111, C-114).
    ...(w.replying ? { replying: { ...faceOfMember(w.replying), first: w.replying.first } } : {}),
    // It began as a forward: the first conversation's subject, which opens it.
    ...(w.forwardedFrom
      ? {
          forwardedFrom:
            w.first?.items.find((x) => x.subject)?.subject ??
            w.first?.thread.lineAddress ??
            w.t('app.inbox.noSubject'),
        }
      : {}),
  };
}
