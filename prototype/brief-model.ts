/**
 * The morning brief (C-031), read live from the inbox and the AI's record (C-022, C-032), so it
 * says only what the inbox's rows and What the AI did say: what is the person's own move (Need you),
 * what nobody on the team has answered for over a day (At risk), and what the AI did since
 * yesterday with what it cost. Nothing is stored, and the brief makes no AI call of its own. Pure.
 */
import { briefLists, needsMe, waitsTooLong } from '../apps/app/src/screens/brief-rules.ts';
import type { AiPage } from './ai-page.ts';
import { type Act, actsOf } from './ai-record-props.ts';
import type { Conversation, Mate } from './data/inbox.ts';
import { FILED } from './data/inbox-ai.ts';
import { workspace } from './data/maya.ts';
import { forMe, lastMessage, listOf, mentions, meOf, otherOf, reminderDue } from './inbox-model.ts';
import type { Inbox } from './inbox-store.ts';

export { RISK_AFTER } from '../apps/app/src/screens/brief-rules.ts';

/** Her calendar day for a moment, as the record groups its rows ("Today", "Yesterday"). */
const dayKey = (iso: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: workspace.timeZone, dateStyle: 'short' }).format(
    new Date(iso),
  );

/** Since yesterday: the record's Yesterday and Today, in her time zone. */
export const sinceYesterday = (iso: string, now: string): boolean =>
  dayKey(iso) >= dayKey(new Date(Date.parse(now) - 86_400_000).toISOString());

/** The AI filed it as a machine's mail (a notification, spam): nobody's to answer. */
const filedByAi = (b: Inbox, x: Conversation) =>
  b.ai.decisions.some((d) => d.conv === x.id && FILED.includes(d.chosen));

/**
 * At risk: one of her people wrote last, over a day ago, and nobody on the team has answered since.
 * Only open mail: snoozed is waiting on purpose, and a machine's mail (a newsletter, what the AI
 * filed) needs no answer. Whoever holds it, it is the team's.
 */
export function atRisk(x: Conversation, b: Inbox): boolean {
  const last = lastMessage(x);
  return (
    x.state === 'open' &&
    waitsTooLong(
      Date.parse(b.now),
      last?.from === 'them' ? last.at : undefined,
      Boolean(x.address) || filedByAi(b, x),
    )
  );
}

/** When `me` last wrote on it: an email or a note; empty when never. */
const lastWordOf = (x: Conversation, me: Mate): string =>
  [...x.messages.filter((m) => m.from === me), ...x.notes.filter((n) => n.by === me)]
    .map((m) => m.at)
    .sort()
    .at(-1) ?? '';

/**
 * It's my move, on a mail in my For me: the AI asks if it's mine; my reminder came back; a teammate
 * mentioned me since I last wrote; or it's mine (I hold it, or it came to my address and nobody
 * holds it) and they wrote last.
 */
export function myMove(x: Conversation, b: Inbox, me: Mate): boolean {
  if (x.state !== 'open' || !forMe(x, me)) return false;
  const since = lastWordOf(x, me);
  return needsMe({
    asked: x.holder === null && x.suggestedFor === me,
    reminded: reminderDue(x, b.now),
    mentioned: x.notes.some((n) => n.by !== me && mentions(n.body, me) && n.at > since),
    mine: x.holder === me || (x.holder === null && x.to === me),
    incoming: !x.address && lastMessage(x)?.from === 'them',
  });
}

/** What the AI did since yesterday, counted as the record counts its week (C-032). */
export interface BriefAi {
  sorted: number;
  drafts: number;
  sent: number;
  /** Cents, with the fractions. */
  cents: number;
  /** Whole cents that left the balance: one each time the running total reached a cent. */
  drawn: number;
}

export interface Brief {
  /** Nothing has come in yet. */
  first: boolean;
  /** Who is looking; none for a watcher, who has no move of their own. */
  me: Mate | null;
  /** My move, not at risk, in For me's order. */
  need: readonly Conversation[];
  /** The team's mail nobody has answered for over a day, the longest waiting first. */
  risk: readonly Conversation[];
  /** Mails the AI sorted, or whose draft a person sent, since yesterday (each once). */
  handled: number;
  ai: BriefAi;
  /**
   * The other one on the team: replies sent since yesterday, the open mail they hold, and whether
   * they are here now (writing back to someone).
   */
  mate: { id: Mate; answered: number; holds: number; online: boolean } | null;
  /** The owner switched the AI off: who, and when. */
  off?: { by: Mate; at: string };
}

const sum = (acts: readonly Act[]) => acts.reduce((n, a) => n + a.cost, 0);
/** Whole cents in a sum of fractions, without the float's crumbs. */
const whole = (cents: number) => Math.floor(Math.round(cents * 1e6) / 1e6);

/** The record's rows since yesterday, counted; the cents drawn follow the running total. */
export function aiSince(acts: readonly Act[], now: string): BriefAi & { handled: number } {
  const recent = acts.filter((a) => sinceYesterday(a.at, now));
  const before = sum(acts.filter((a) => !sinceYesterday(a.at, now)));
  const cents = sum(recent);
  const took = recent.filter((a) => a.purpose === 'decide' || a.result === 'sent');
  return {
    sorted: recent.filter((a) => a.purpose === 'decide').length,
    drafts: recent.filter((a) => a.purpose === 'write' && a.result !== 'failed').length,
    sent: recent.filter((a) => a.result === 'sent').length,
    cents,
    drawn: whole(before + cents) - whole(before),
    handled: new Set(took.map((a) => a.conv)).size,
  };
}

/** When a conversation's last email came. */
const lastAt = (x: Conversation) => lastMessage(x)?.at ?? '';

/** The brief for whoever the inbox is looking as, from the inbox and the AI's record. */
export function briefOf(b: Inbox, ai: AiPage): Brief {
  const me = meOf(b.as);
  const { need, risk } = briefLists(
    b.convs,
    me ? listOf(b.convs, 'for-me', me) : [],
    (x) => (atRisk(x, b) ? lastAt(x) : undefined),
    (x) => me !== null && myMove(x, b, me),
  );
  const { handled, ...counts } = aiSince(actsOf(b, ai), b.now);
  const other = me === null ? null : otherOf(me);
  return {
    first: b.convs.length === 0,
    me,
    need,
    risk,
    handled,
    ai: counts,
    mate: other
      ? {
          id: other,
          answered: b.convs
            .flatMap((x) => x.messages)
            .filter((m) => m.from === other && sinceYesterday(m.at, b.now)).length,
          holds: b.convs.filter((x) => x.state === 'open' && x.holder === other).length,
          online: b.convs.some((x) => x.state === 'open' && x.replying === other),
        }
      : null,
    off: b.ai.off,
  };
}
