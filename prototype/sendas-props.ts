/**
 * The send-as card's props from the page (C-113): who looks, whose address it is, the yes in force
 * or the last one, a try after it ended, the ends she can pick, and the record, newest first.
 */
import { formatDate } from '@buffcore/i18n';
import type { SendAsProps, SendAsRecord } from '../apps/app/src/screens/send-as.ts';
import { workspace } from './data/maya.ts';
import { type Grant, type UntilId, untilChoices } from './data/send-as.ts';
import type { Member } from './data/team.ts';
import { dayAt } from './day-words.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { firstOf, hueOfMember } from './sendas-lines.ts';
import { activeGrant, lastGrant } from './sendas-store.ts';
import type { Page } from './store.ts';

const zone = workspace.timeZone;

/** "Thu, Nov 19, 6:00 PM": when a yes ends, in her time. */
export const endsAt = (c: Common, at: string) =>
  formatDate(c.locale, at, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone: zone,
  });

/** When a yes ended: its end, or its time once that has come. */
const endedOf = (g: Grant, now: string): string | null =>
  g.ended ?? (g.until !== null && g.until <= now ? g.until : null);

export const personOf = (m: Member) => ({ name: m.name, first: firstOf(m), hue: hueOfMember(m) });

/** The ends she can pick, as words: "Until 6:00 PM today", "Until Friday, 6:00 PM", "Until I turn it off". */
function untilOptions(c: Common) {
  return untilChoices.map((x) => ({
    id: x.id,
    label: c.t(`app.sendas.until.${x.id}`, {
      time: x.at ? formatDate(c.locale, x.at, { timeStyle: 'short', timeZone: zone }) : '',
      day: x.at ? formatDate(c.locale, x.at, { weekday: 'long', timeZone: zone }) : '',
    }),
  }));
}

/** Every yes on the line, each email sent with it, each end and each try, newest first. */
function recordOf(page: Page, line: string, c: Common): SendAsRecord[] {
  const s = page.sendAs;
  const when = (at: string) => dayAt(c.locale, at, true);
  const out: (SendAsRecord & { at: string })[] = [];
  for (const g of s.grants.filter((x) => x.line === line)) {
    const until = g.until ? endsAt(c, g.until) : null;
    out.push({ id: `${g.id}-yes`, kind: 'granted', at: g.from, when: when(g.from), until });
    for (const u of s.uses.filter((x) => x.grant === g.id)) {
      out.push({ id: u.id, kind: 'used', at: u.at, when: when(u.at), to: u.to });
    }
    const ended = endedOf(g, page.now);
    if (ended) out.push({ id: `${g.id}-end`, kind: g.how ?? 'time', at: ended, when: when(ended) });
  }
  for (const x of s.tries.filter((y) => y.line === line)) {
    out.push({ id: x.id, kind: 'tried', at: x.at, when: when(x.at) });
  }
  // Newest first; what happened in the same minute keeps its order, the latest on top.
  return out
    .reverse()
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ at: _, ...r }) => r);
}

/** The card for one member's own address, seen by its owner or by the teammate. */
export function sendAsOf(
  page: Page,
  c: Common,
  dispatch: Dispatch,
  line: { id: string; address: string; owner: Member },
): SendAsProps {
  const s = page.sendAs;
  const me = s.viewer === 'owner' ? line.owner : page.team.members.find((m) => m.role !== 'owner');
  const viewer = me?.id === line.owner.id ? 'owner' : 'teammate';
  // Whoever else sends on the team, the Owner included: Sam may let Maya send as him (C-113).
  const others = page.team.members.filter((m) => m.id !== line.owner.id && m.role !== 'watcher');
  const mate = viewer === 'owner' ? others[0] : me;
  const live = activeGrant(s, line.id, page.now);
  const last = lastGrant(s, line.id);
  const ended = !live && last ? endedOf(last, page.now) : null;
  // A try after the last yes ended: nothing went, and both of them see it.
  const tried = ended
    ? s.tries.filter((x) => x.line === line.id && x.at >= ended).at(-1)
    : undefined;
  return {
    viewer,
    owner: personOf(line.owner),
    mate: mate ? personOf(mate) : null,
    state: live ? 'allowed' : ended ? 'ended' : 'none',
    how: last?.how ?? 'time',
    until: live?.until ? endsAt(c, live.until) : null,
    endedAt: ended ? endsAt(c, ended) : undefined,
    triedAt: tried ? endsAt(c, tried.at) : undefined,
    asked: s.asked,
    address: line.address,
    untilOptions: untilOptions(c),
    // None chosen after Take back: she picks the next end again.
    selectedUntil: s.until ?? '',
    record: recordOf(page, line.id, c),
    onUntil: (id) => dispatch({ type: 'sendas-until', line: line.id, until: id as UntilId }),
    onGrant: () => {
      if (mate)
        dispatch({ type: 'sendas-grant', line: line.id, member: mate.id, by: line.owner.id });
    },
    onTakeBack: () => dispatch({ type: 'sendas-take-back', line: line.id }),
    onAsk: () => dispatch({ type: 'sendas-ask' }),
    onInvite: () => dispatch({ type: 'team-invite' }),
  };
}
