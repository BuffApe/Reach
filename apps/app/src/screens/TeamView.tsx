import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { OwnerLine } from '../../../../design/components/OwnerLine.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import type { TeamRole } from './TeamRoles.tsx';
import { TeamRows } from './TeamRows.tsx';

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: TeamRole;
  /** It is her. */
  you?: boolean;
  /** Their hue, when the team has one for them; left out, the face draws one from the name. */
  hue?: number;
}

export interface TeamInviteRow {
  id: string;
  email: string;
  role: TeamRole;
}

export interface TeamViewProps {
  members: readonly TeamMember[];
  /** People invited who have not joined yet. */
  invites: readonly TeamInviteRow[];
  /** Someone was just removed: it says so for a few seconds, with Undo. */
  removed?: { id: string; name: string };
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /** Only the Owner invites and changes roles (C-125): without these the list only shows. */
  onInvite?: () => void;
  onOpen?: (id: string) => void;
  /** Who does, when the person looking isn't the Owner: her face and first name, said once. */
  owner?: FacePerson & { first: string };
  onUndo?: () => void;
  onDismiss?: () => void;
}

/**
 * Team (C-072, in More): who works with her, who is invited, and what each may do, as one card of
 * faces (PEOPLE-07). Alone, it is her own row, one line and a button to invite someone.
 */
export function TeamView(p: TeamViewProps) {
  const t = useT();
  const alone = p.members.length === 1 && p.invites.length === 0;
  return (
    <PageFrame
      title={t('app.team.title')}
      intro={alone ? undefined : t('app.team.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        p.onInvite ? (
          <Button size="lg" disabled={p.offline} onPress={p.onInvite}>
            {t('app.team.invite')}
          </Button>
        ) : undefined
      }
      overlay={
        p.removed ? (
          <ToastHost
            toasts={[
              {
                id: p.removed.id,
                message: t('app.team.removed', { name: p.removed.name }),
                actionLabel: t('app.team.undo'),
                onAction: p.onUndo,
              },
            ]}
            onDismiss={() => p.onDismiss?.()}
            aboveTabs
          />
        ) : undefined
      }
    >
      {p.owner ? (
        <OwnerLine owner={p.owner}>
          {t('app.team.ownerManages', { first: p.owner.first })}
        </OwnerLine>
      ) : null}
      <TeamRows members={p.members} invites={p.invites} onOpen={p.onOpen} />
      {alone ? (
        <View style={styles.alone}>
          <Text weight="semibold" color="text-strong">
            {t('app.team.alone')}
          </Text>
          <Text color="text-muted">{t('app.team.aloneBody')}</Text>
        </View>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** Her own row, then what Team will hold: the line and its one sentence read as one block. */
  alone: { gap: theme.space['space-1'] },
}));
