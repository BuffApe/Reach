import type { T } from '@buffcore/i18n';
import { Face, type FaceSize } from '../../../../design/components/Face.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';

/** A face on the team: the name read aloud, and the hue every screen draws it with. */
export interface TeamFace {
  name: string;
  hue: number;
}

/**
 * Whose a line is (C-113): her own address, a teammate's own, or the team's, which everyone on it
 * sends from. The team's carries the workspace's name, for its mark.
 */
export type LineOwner =
  | { kind: 'you'; face: TeamFace }
  | { kind: 'mate'; face: TeamFace; first: string }
  | { kind: 'team'; faces: readonly TeamFace[]; workspace?: string };

/**
 * The owner's face: one person's, solid as the team's are. The team's address wears the
 * workspace's mark (PEOPLE-11), the rail's letter on ink, so "The team's" never looks like the
 * Owner's own; until its name is known, the first two faces stand in, the second small.
 */
export function OwnerFace({ owner, size }: { owner: LineOwner; size: FaceSize }) {
  if (owner.kind !== 'team') {
    return <Face name={owner.face.name} hue={owner.face.hue} team size={size} />;
  }
  if (owner.workspace) return <Mark name={owner.workspace} size={size} />;
  const [first, second] = owner.faces;
  if (!first) return null;
  return (
    <Face
      name={first.name}
      hue={first.hue}
      team
      size={size}
      badge={second ? { name: second.name, hue: second.hue, team: true } : undefined}
    />
  );
}

/** Whose it is, in one word: "Yours", "Sam's", "The team's". */
export function ownerWord(t: T, owner: LineOwner): string {
  if (owner.kind === 'you') return t('app.lines.owner.you');
  if (owner.kind === 'mate') return t('app.lines.owner.mate', { name: owner.first });
  return t('app.lines.owner.team');
}
