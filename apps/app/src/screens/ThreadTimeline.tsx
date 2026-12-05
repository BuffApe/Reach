import { useT } from '@buffcore/i18n/react';
import type { ReactNode } from 'react';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { laidOut } from '../../../../design/components/MailBody.tsx';
import { Timeline, type TimelineItem } from '../../../../design/components/Timeline.tsx';
import type { MailActions, ThreadEntry } from './inbox-types.ts';
import { ThreadMail, ThreadMailNote, ThreadMailUnder } from './ThreadMail.tsx';

export interface ThreadTimelineProps {
  entries: readonly ThreadEntry[];
  /** `mail` on a tablet or computer (older emails folded), `chat` on a phone (bubbles). */
  layout: 'mail' | 'chat';
  /** A teammate writing back now: three live dots and "Sam is replying" at the end. */
  replying?: FacePerson & { first: string };
  /** How many older emails a long thread keeps folded away; left out when all show. */
  earlier?: number;
  onEarlier?: () => void;
  /** What a tap on a mail's pictures, history or files does (C-112). */
  mail?: MailActions;
  /** A computer's newest mail block: its quiet tools at its head's end (Reply all, Forward). */
  tools?: ReactNode;
}

type Message = Extract<ThreadEntry, { kind: 'message' }>;

/** Who sent it and where: "to hello@", "from maya@", a sender's own address, as whom, or her product. */
function useMeta() {
  const t = useT();
  return (e: Message): string => {
    if (e.from === 'them') {
      return e.sender
        ? t('app.thread.fromTo', { from: e.sender, address: e.address })
        : t('app.thread.to', { address: e.address });
    }
    if (e.product) return t('app.thread.fromProduct', { template: e.product });
    return e.sentAs
      ? t('app.thread.sentAs', { name: e.sentAs.by, as: e.sentAs.as, address: e.address })
      : t('app.thread.from', { address: e.address });
  };
}

/**
 * A note's head: the author by first name, and the clock time alone when the email before it was
 * the same day, since the stamp or the mail's head above already says the day (SYS-09).
 */
function noteOf(e: Extract<ThreadEntry, { kind: 'note' }>, day: string | undefined): TimelineItem {
  const clock = e.clock && e.day !== undefined && e.day === day ? e.clock : e.time;
  return { kind: 'note', id: e.id, who: e.who, name: e.first, body: e.body, time: clock };
}

/** Each entry as the timeline draws it: an email (with how it reads), a note, or who picked it up. */
function useItems(p: ThreadTimelineProps): TimelineItem[] {
  const t = useT();
  const meta = useMeta();
  // On a phone a mail reads at body size, its pictures' line above its card.
  const phone = p.layout === 'chat';
  const chat = { size: phone ? 'body' : 'body-sm', phone } as const;
  const newest = p.entries.findLastIndex((e) => e.kind === 'message');
  // The day of the last email drawn so far: a note after it on that day says only its time.
  let day: string | undefined;
  return p.entries.map((e, i): TimelineItem => {
    if (e.kind === 'note') return noteOf(e, day);
    if (e.kind === 'holder') {
      return {
        kind: 'holder',
        id: e.id,
        who: e.who,
        label: t(`app.thread.event.${e.event}${e.you ? '.you' : ''}`, {
          name: e.by,
          other: e.other ?? '',
        }),
      };
    }
    day = e.day;
    const mail = e.mail && p.mail ? { id: e.id, mail: e.mail, actions: p.mail, ...chat } : null;
    // On a phone only mail laid out as a page takes the full width; plain mail with files or
    // history stays a bubble on its own side, with them under it (INBOX-11).
    const wide = mail && !(phone && !laidOut(mail.mail)) ? mail : null;
    const out = e.from !== 'them';
    const line = e.cc ? t('app.thread.cc', { names: e.cc }) : undefined;
    // A phone's bubble has no meta line: who sent it as whom, and who was copied, are said under it.
    const said = [e.sentAs || e.product ? meta(e) : undefined, line].filter(Boolean).join(' · ');
    return {
      kind: 'message',
      id: e.id,
      who: e.who,
      direction: out ? 'out' : 'in',
      body: e.body,
      time: e.time,
      day: e.day,
      channel: 'email',
      to: meta(e),
      line,
      content: wide ? <ThreadMail {...wide} /> : undefined,
      above: wide?.phone ? <ThreadMailNote {...wide} /> : undefined,
      under: mail && !wide ? <ThreadMailUnder {...mail} end={out} /> : undefined,
      said: phone && said ? said : undefined,
      tools: !phone && i === newest ? p.tools : undefined,
    };
  });
}

/**
 * A thread as one timeline (C-020, C-114, C-112): emails as mail blocks or bubbles, read cleanly
 * with their pictures, history and files; the team's notes on the cream card, who picked it up as
 * a quiet line, and "Sam is replying" while he is.
 */
export function ThreadTimeline(p: ThreadTimelineProps) {
  const t = useT();
  const items = useItems(p);
  if (p.replying) {
    items.push({
      kind: 'replying',
      id: 'replying',
      who: p.replying,
      label: t('app.inbox.replying', { name: p.replying.first }),
    });
  }
  return (
    <Timeline
      items={items}
      layout={p.layout}
      earlierLabel={p.earlier ? t('app.thread.earlier', { count: p.earlier }) : undefined}
      onEarlier={p.onEarlier}
      words={{
        private: t('app.thread.private'),
        loading: t('app.load.title'),
        loadingBody: t('app.load.body'),
        emptyTitle: t('app.thread.emptyTitle'),
        emptyBody: t('app.thread.emptyBody'),
        errorTitle: t('app.load.error.title'),
        errorBody: t('app.load.error.body'),
        retry: t('app.load.retry'),
      }}
    />
  );
}
