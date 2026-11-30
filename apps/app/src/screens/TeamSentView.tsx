import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { CopiedToast, TeamLink } from './TeamLink.tsx';
import type { TeamRole } from './TeamRoles.tsx';

export interface TeamSentViewProps {
  email: string;
  /** What they may do once they join. */
  joinsAs: TeamRole;
  /** Left out when BuffCore has no link to give (see the invite view); then no link is shown. */
  link?: string;
  copied?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onCopy?: () => void;
  onDone: () => void;
  /** Their own address (C-113), theirs once they join; left out when she gave them none. */
  ownAddress?: string;
}

/** Invite sent (C-072): who it went to, what they may do, and the link in case it gets lost. */
export function TeamSentView(p: TeamSentViewProps) {
  const t = useT();
  return (
    // The invite task's last step (PEOPLE-20): one state line says it went, to whom and as what;
    // the role's sentence is the invite's, not this.
    <PageFrame
      title={t('app.team.invite')}
      onClose={p.onDone}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" onPress={p.onDone}>
          {t('app.team.sent.done')}
        </Button>
      }
      overlay={p.copied ? <CopiedToast /> : undefined}
    >
      <StateLine
        tone="done"
        title={t('app.team.sent.to', { email: p.email })}
        body={t('app.team.sent.as', { role: t(`app.team.role.${p.joinsAs}`) })}
      />
      {p.ownAddress ? (
        <Text color="text-muted">{t('app.own.sent', { address: p.ownAddress })}</Text>
      ) : null}
      {p.link === undefined ? null : <TeamLink link={p.link} onCopy={p.onCopy} />}
    </PageFrame>
  );
}
