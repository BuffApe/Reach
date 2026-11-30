import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { ProfileHeader } from '../../../../design/components/ProfileHeader.tsx';
import { type OwnAddress, OwnAddressOffer } from './OwnAddressOffer.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { CopiedToast, TeamLink } from './TeamLink.tsx';
import { RoleChoice, type TeamRole } from './TeamRoles.tsx';

export interface TeamPersonViewProps {
  name: string;
  email: string;
  role: TeamRole;
  /** Their hue, when the team has one for them; left out, the face draws one from the name. */
  hue?: number;
  /** An invite that has not been accepted: it can be sent again or canceled. */
  pending?: boolean;
  /** The invite was just sent again. */
  resent?: boolean;
  /** Their own address on the team's domain (C-113), for someone who sends: a Teammate. */
  own?: OwnAddress;
  /** The link of the invitation just sent again, shown once, only to its sender (C-124). */
  link?: string;
  copied?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onCopy?: () => void;
  onRole: (role: TeamRole) => void;
  onResend: () => void;
  onCancel: () => void;
  /** Takes them off her team now: no question first; the list offers Undo for a few seconds. */
  onRemove: () => void;
}

/** One person on her team, or one invite waiting (C-072): what they may do, and a way to change it. */
export function TeamPersonView(p: TeamPersonViewProps) {
  const t = useT();
  // An invite waiting is a task (PEOPLE-20): "Invite" in its bar, the address once under it with
  // where it stands, and Close at the start with no tabs. Someone on the team is a pushed page led
  // by their solid face, the name and the address once (PEOPLE-07). No chip either way.
  return (
    <PageFrame
      title={p.pending ? t('app.team.inviteOne') : p.name}
      heading={p.pending ? p.email : null}
      intro={p.pending ? t(p.resent ? 'app.team.resent' : 'app.team.pending') : undefined}
      onBack={p.pending ? undefined : p.onBack}
      onClose={p.pending ? p.onBack : undefined}
      secondary={
        p.pending ? (
          <Button variant="ghost" size="lg" disabled={p.offline} onPress={p.onCancel}>
            {t('app.team.cancel')}
          </Button>
        ) : undefined
      }
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      overlay={p.copied ? <CopiedToast /> : undefined}
      primary={
        p.pending ? (
          <Button size="lg" disabled={p.offline} onPress={p.onResend}>
            {t('app.team.resend')}
          </Button>
        ) : (
          <Button variant="secondary" size="lg" disabled={p.offline} onPress={p.onRemove}>
            {t('app.team.remove')}
          </Button>
        )
      }
    >
      {p.pending ? null : (
        <ProfileHeader size="page" name={p.name} hue={p.hue} team email={p.email} />
      )}
      {p.link === undefined ? null : <TeamLink link={p.link} onCopy={p.onCopy} />}
      <RoleChoice role={p.role} onRole={p.onRole} />
      {p.own ? <OwnAddressOffer {...p.own} disabled={p.offline} /> : null}
      {p.pending ? null : (
        <Text color="text-muted">{t('app.team.removeNote', { name: p.name })}</Text>
      )}
    </PageFrame>
  );
}
