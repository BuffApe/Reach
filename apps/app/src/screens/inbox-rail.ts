/**
 * The inbox's places as the views column and the phone's list draw them (Q18): For me, Shared and
 * Everything; then Sent, Drafts, Snoozed, Done and Spam, each with its count; then one per address,
 * with its owner's face (C-145). And the team at the column's foot, with who is replying to whom.
 */
import { useT } from '@buffcore/i18n/react';
import type { IconName } from '@buffcore/ui';
import { initialsOf } from '../../../../design/components/Face.tsx';
import type { RailGroup, RailItem, RailMate } from '../../../../design/components/SideRail.tsx';
import type { InboxMate, InboxPlace } from './inbox-types.ts';

/** Each view's and folder's glyph; an address shows its owner's face, or the mail glyph when shared. */
const GLYPH: Record<string, IconName> = {
  'for-me': 'user',
  shared: 'users',
  everything: 'layers',
  sent: 'arrow-up-right',
  drafts: 'file-text',
  snoozed: 'clock',
  done: 'check',
  spam: 'circle-alert',
};

/** A place's word: an address's own, or the view's through `t()`. */
export function usePlaceLabel() {
  const t = useT();
  return (p: Pick<InboxPlace, 'key' | 'address'>) => p.address ?? t(`app.inbox.view.${p.key}`);
}

/** A place as one item: its glyph or face, its word and its count. */
export function usePlaceItem() {
  const label = usePlaceLabel();
  return (p: InboxPlace): RailItem => ({
    key: p.key,
    label: label(p),
    count: p.count,
    face: p.owner,
    icon: p.owner ? undefined : (GLYPH[p.key] ?? 'mail'),
  });
}

/** The places in their three groups: the views, the folders, the addresses under their head. */
export function useInboxGroups(places: readonly InboxPlace[]): RailGroup[] {
  const t = useT();
  const item = usePlaceItem();
  const of = (group: InboxPlace['group']) => places.filter((p) => p.group === group).map(item);
  // The folders come before the addresses, which grow with the team: on a laptop's window Sent and
  // Drafts stay in sight, and the last addresses scroll (C-145).
  return [
    { key: 'views', items: of('views') },
    { key: 'folders', items: of('folders') },
    { key: 'addresses', head: t('app.inbox.addresses'), items: of('addresses') },
  ];
}

/** The team at the foot: "You", "Replying to Dana" with live dots, or their own address. */
export function useInboxTeam(team: readonly InboxMate[]): RailMate[] {
  const t = useT();
  return team.map(({ key, first, you, replyingTo, ...face }) => ({
    ...face,
    key,
    // The column says the first name; the face keeps both initials of the full one.
    initials: face.initials ?? initialsOf(face.name),
    name: first,
    presence: true,
    replying: Boolean(replyingTo),
    status: you
      ? t('app.inbox.you')
      : replyingTo
        ? t('app.inbox.replyingTo', { name: replyingTo })
        : t('app.inbox.around'),
  }));
}
