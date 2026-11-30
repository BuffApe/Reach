/**
 * Everyone's own address, and sending as a teammate (C-113), read as the screens want it: whose a
 * line is, the ends she can pick, and the send-as card with its record. Pure: the routes feed it
 * what `channels` answers, and it needs no server and no React.
 */
import type { RouteOutput } from '@buffcore/contracts';
import { formatDate, type T } from '@buffcore/i18n';
import type { Option } from '@buffcore/ui';
import type { listSendAs } from 'channels-extension/send-as-contract';
import { hueOf } from '../../../../design/components/Face.tsx';
import { dayTime } from './formats.ts';
import type { LineOwner, TeamFace } from './LineOwner.tsx';
import type { SendAsPerson, SendAsProps, SendAsRecord } from './send-as.ts';
import type { TeamMember } from './TeamView.tsx';

export type Grant = RouteOutput<typeof listSendAs>['grants'][number];
export type Use = RouteOutput<typeof listSendAs>['uses'][number];

/** A person's first name: what the screens call them. */
export const firstOf = (name: string) => name.trim().split(/\s+/)[0] ?? name;

/** The face the screens draw for a person: one hue for a name, everywhere. */
export const faceOf = (person: { name: string }): TeamFace => ({
  name: person.name,
  hue: hueOf(person.name),
});

const personOf = (m: { name: string }): SendAsPerson => ({
  name: m.name,
  first: firstOf(m.name),
  hue: hueOf(m.name),
});

/**
 * Whose a line is: the team's shared address (its first two faces, hers first, and the workspace's
 * name for its mark once it is known), her own, or a teammate's own. A shared address is shown to
 * everyone who sends, never to a Watcher.
 */
export function ownerOf(
  line: { personal: boolean; ownerId: string | null },
  people: readonly TeamMember[],
  meId: string,
  workspace?: string,
): LineOwner {
  if (!line.personal) {
    const faces = people
      .filter((m) => m.role !== 'watcher')
      .slice(0, 2)
      .map(faceOf);
    return workspace ? { kind: 'team', faces, workspace } : { kind: 'team', faces };
  }
  const owner = people.find((m) => m.id === line.ownerId);
  const face = faceOf(owner ?? { name: '' });
  return line.ownerId === meId
    ? { kind: 'you', face }
    : { kind: 'mate', face, first: firstOf(owner?.name ?? '') };
}

/** When a yes ends or ended, short, in the reader's language and zone ("Thu, Nov 19, 6:00 PM"). */
export const endsAt = (locale: string, at: string) =>
  formatDate(locale, at, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

export type UntilId = 'tonight' | 'tomorrow' | 'friday' | 'off';

/** 6 PM, on the day of `day`, in the reader's own zone. */
function sixPm(day: Date, plus = 0): Date {
  const at = new Date(day);
  at.setDate(at.getDate() + plus);
  at.setHours(18, 0, 0, 0);
  return at;
}

/**
 * The ends she can pick: 6 PM today (while it is more than an hour away), 6 PM tomorrow, 6 PM this
 * Friday (when it is two to four days away), or until she turns it off.
 */
export function untilChoices(now: Date): { id: UntilId; at: Date | null }[] {
  const out: { id: UntilId; at: Date | null }[] = [];
  const tonight = sixPm(now);
  if (tonight.getTime() - now.getTime() > 60 * 60 * 1000) out.push({ id: 'tonight', at: tonight });
  out.push({ id: 'tomorrow', at: sixPm(now, 1) });
  const ahead = (5 - now.getDay() + 7) % 7;
  if (ahead >= 2 && ahead <= 4) out.push({ id: 'friday', at: sixPm(now, ahead) });
  out.push({ id: 'off', at: null });
  return out;
}

/** The ends as words: "Until 6:00 PM today", "Until Friday, 6:00 PM", "Until you turn it off". */
export function untilOptions(t: T, locale: string, now: Date): Option[] {
  return untilChoices(now).map(({ id, at }) => ({
    id,
    label: t(`app.sendas.until.${id}`, {
      time: at ? formatDate(locale, at, { timeStyle: 'short' }) : '',
      day: at ? formatDate(locale, at, { weekday: 'long' }) : '',
    }),
  }));
}

/** Every yes, each email sent with it and each end, newest first; what came in one minute keeps its order. */
function recordOf(locale: string, grants: readonly Grant[], uses: readonly Use[], now: Date) {
  // The year only when it isn't this one (PEOPLE-23).
  const when = (at: string) => dayTime(locale, at, now.getTime(), { time: true, timeZone: zone() });
  const out: (SendAsRecord & { at: string })[] = [];
  for (const g of [...grants].reverse()) {
    const to = g.endedAt ?? '9999';
    out.push({
      id: `${g.id}-yes`,
      kind: 'granted',
      at: g.startsAt,
      when: when(g.startsAt),
      until: g.endsAt ? endsAt(locale, g.endsAt) : null,
    });
    for (const u of [...uses].reverse()) {
      if (u.memberId === g.memberId && u.at >= g.startsAt && u.at <= to) {
        out.push({ id: u.id, kind: 'used', at: u.at, when: when(u.at), to: u.peer });
      }
    }
    if (g.endedAt) {
      out.push({
        id: `${g.id}-end`,
        kind: g.endedHow ?? 'time',
        at: g.endedAt,
        when: when(g.endedAt),
      });
    }
  }
  return out
    .reverse()
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ at: _at, ...rest }) => rest);
}

export interface SendAsInput {
  t: T;
  locale: string;
  now: Date;
  line: { id: string; address: string; ownerId: string | null };
  people: readonly TeamMember[];
  meId: string;
  grants: readonly Grant[];
  uses: readonly Use[];
  /** The end chosen now; empty after she took it back, until she picks again. */
  picked: string;
  /** Whether she may invite someone (the Owner): alone on the team, the card offers it. */
  canInvite: boolean;
  onUntil: (id: string) => void;
  onGrant: (memberId: string, until: Date | null) => void;
  onTakeBack: (grantId: string) => void;
  onInvite: () => void;
}

/**
 * The card for someone's own address, seen by its owner or by the teammate: who may send as them
 * (the teammate with a yes now or before, else the first teammate), where it stands, the ends to
 * pick and the record.
 */
export function sendAsProps(i: SendAsInput): SendAsProps {
  const viewer = i.line.ownerId === i.meId ? 'owner' : 'teammate';
  const owner = i.people.find((m) => m.id === i.line.ownerId);
  const others = i.people.filter((m) => m.id !== i.line.ownerId && m.role !== 'watcher');
  const lastMate = i.grants[0]?.memberId;
  const mate =
    viewer === 'owner'
      ? (others.find((m) => m.id === lastMate) ?? others[0])
      : i.people.find((m) => m.id === i.meId);
  const theirs = i.grants.filter((g) => g.memberId === mate?.id);
  const standing = theirs.find((g) => g.endedAt === null);
  const last = theirs[0];
  return {
    viewer,
    owner: personOf(owner ?? { name: '' }),
    mate: mate ? personOf(mate) : null,
    state: standing ? 'allowed' : last ? 'ended' : 'none',
    how: last?.endedHow ?? undefined,
    until: standing?.endsAt ? endsAt(i.locale, standing.endsAt) : null,
    endedAt: !standing && last?.endedAt ? endsAt(i.locale, last.endedAt) : undefined,
    address: i.line.address,
    untilOptions: untilOptions(i.t, i.locale, i.now),
    selectedUntil: i.picked,
    record: recordOf(i.locale, theirs, i.uses, i.now),
    onUntil: i.onUntil,
    onGrant: () => {
      const end = untilChoices(i.now).find((x) => x.id === i.picked);
      if (mate && end) i.onGrant(mate.id, end.at);
    },
    onTakeBack: () => {
      if (standing) i.onTakeBack(standing.id);
    },
    ...(i.canInvite ? { onInvite: i.onInvite } : {}),
  };
}

/** Who may send as her now, and until when, for her row in Lines; undefined when nobody may. */
export function standingOf(
  locale: string,
  grants: readonly Grant[],
  people: readonly TeamMember[],
): { name: string; until: string | null } | undefined {
  const g = grants.find((x) => x.endedAt === null);
  const who = g && people.find((m) => m.id === g.memberId);
  return g && who
    ? { name: firstOf(who.name), until: g.endsAt ? endsAt(locale, g.endsAt) : null }
    : undefined;
}
