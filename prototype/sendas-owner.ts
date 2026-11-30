/**
 * Whose a line is, as the views draw it (C-113): yours, a teammate's, or the team's, from the phone
 * it is on; the name a shared address signs with; and the emails a teammate sent as her.
 */
import type { LineOwner } from '../apps/app/src/screens/LineOwner.tsx';
import type { LineMessage } from '../apps/app/src/screens/LineView.tsx';
import type { SenderNameProps } from '../apps/app/src/screens/SenderName.tsx';
import { maya, workspace } from './data/maya.ts';
import { addressNames } from './data/send-as.ts';
import type { Member } from './data/team.ts';
import { dayAt } from './day-words.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { firstOf, type OwnedLine, type Owner } from './sendas-lines.ts';
import { endsAt, personOf } from './sendas-props.ts';
import { activeGrant } from './sendas-store.ts';
import type { Page } from './store.ts';

/** Whose phone it is: hers, or the teammate's (Sam's) when the prototype shows his side. */
export const viewerOf = (page: Page): Member | undefined =>
  page.sendAs.viewer === 'owner'
    ? page.team.members.find((m) => m.role === 'owner')
    : page.team.members.find((m) => m.role !== 'owner');

export function lineOwnerOf(page: Page, owner: Owner): LineOwner {
  if (owner.kind === 'team') {
    const faces = page.team.members.filter((m) => m.role !== 'watcher').map(personOf);
    // The team's address wears the workspace's mark (PEOPLE-11).
    return { kind: 'team', faces, workspace: workspace.name };
  }
  const face = personOf(owner.member);
  return owner.member.id === viewerOf(page)?.id
    ? { kind: 'you', face }
    : { kind: 'mate', face, first: face.first };
}

/** On her own address, in her list: the teammate who may send as her now, and until when. */
export function rowSendAs(page: Page, x: OwnedLine, c: Common) {
  if (x.owner.kind !== 'member' || x.owner.member.id !== viewerOf(page)?.id) return undefined;
  const live = activeGrant(page.sendAs, x.line.id, page.now);
  const mate = page.team.members.find((m) => m.id === live?.member);
  if (!live || !mate) return undefined;
  return { name: personOf(mate).first, until: live.until ? endsAt(c, live.until) : null };
}

/** A shared address's sender name: the writer's ("Sam at Lumen Notes"), or its own. */
export function signOf(
  page: Page,
  x: OwnedLine,
  address: string,
  c: Common,
  dispatch: Dispatch,
): SenderNameProps | undefined {
  const own = addressNames[x.line.id];
  if (x.owner.kind !== 'team' || !own) return undefined;
  // The example is the teammate when there is one: "Sam at Lumen Notes", as the change says.
  const writer =
    page.team.members.find((m) => m.role === 'teammate') ?? page.team.members.find(Boolean);
  return {
    writer: c.t('app.sendas.sign.writer', {
      name: writer ? personOf(writer).first : '',
      business: workspace.name,
    }),
    own,
    address,
    selected: page.sendAs.signs[x.line.id] ?? 'person',
    onSelect: (sign) => dispatch({ type: 'sendas-sign', line: x.line.id, sign }),
  };
}

/** The emails a teammate sent as her from this line, as its messages, newest first. */
export function usesOf(page: Page, line: string, c: Common): LineMessage[] {
  const grants = page.sendAs.grants.filter((g) => g.line === line).map((g) => g.id);
  const mine = viewerOf(page)?.id;
  return page.sendAs.uses
    .filter((u) => grants.includes(u.grant))
    .map((u) => {
      const by = page.team.members.find((m) => m.id === u.member);
      return {
        id: u.id,
        direction: 'out' as const,
        who: u.to,
        subject: u.subject,
        time: dayAt(c.locale, u.at, true),
        // On her phone it says who sent it as her; on his, it is his own.
        by: by && by.id !== mine ? personOf(by).first : undefined,
      };
    })
    .reverse();
}

/** What a line is for, in the list: a teammate's own line is "Sam's own line" on her phone. */
export function purposeWord(page: Page, x: OwnedLine, c: Common): string {
  const o = x.owner;
  if (o.kind === 'member' && o.member.id !== viewerOf(page)?.id && x.purpose === 'own') {
    return c.t('app.line.purpose.theirs', { name: firstOf(o.member) });
  }
  return c.t(`app.line.purpose.${x.purpose}`);
}

/** What a line is for, on its row: the team's starting address says it serves until the domain is. */
export function rowPurpose(page: Page, x: OwnedLine, c: Common): string {
  if (x.purpose !== 'own') return purposeWord(page, x, c);
  // Someone's own says "Own", and whose it is after it ("Own · Sam’s", PEOPLE-12).
  return c.t(x.owner.kind === 'team' ? 'app.line.purpose.starter' : 'app.lines.row.own');
}

/** Whose Home it is: hers, or Sam's once he joined and the phone is his (C-124). */
export function homeWho(page: Page) {
  const me = viewerOf(page) ?? page.team.members.find((m) => m.role === 'owner');
  const face = me ? personOf(me) : { name: maya.name, first: maya.firstName, hue: maya.hue };
  // The setup is the Owner's: anyone else reads no "Done" line of hers (PEOPLE-13).
  return {
    name: face.first,
    me: { name: face.name, hue: face.hue },
    ...(me && me.role !== 'owner' ? { owner: false } : {}),
  };
}
