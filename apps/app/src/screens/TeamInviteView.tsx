import { useT } from '@buffcore/i18n/react';
import { Button, IconButton, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';
import { type OwnAddress, OwnAddressOffer } from './OwnAddressOffer.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { RoleChoice, type TeamRole } from './TeamRoles.tsx';

export interface TeamInviteViewProps {
  email: string;
  role: TeamRole;
  /**
   * The invite link, for sending it herself. Left out when BuffCore has none to give (it keeps an
   * invitation's token to the email), and then the link's part of the screen is not shown.
   */
  link?: string;
  /** She copied the link: say "Copied". */
  copied?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onEmail: (email: string) => void;
  onRole: (role: TeamRole) => void;
  onSend: () => void;
  onCopy?: () => void;
  /** Their own address on her domain (C-113), offered once the email reads right, for a Teammate. */
  own?: OwnAddress;
  /**
   * The address typed is on her own domain and nobody reads it yet (C-124): its part before the @.
   * The invitation would never reach them, so it says so in one line and won't send.
   */
  unread?: string;
}

const styles = StyleSheet.create((theme) => ({
  copyable: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  grow: { flex: 1, minWidth: 0 },
}));

/** Invite someone (C-072): their email and what they may do, or a link she sends herself. */
export function TeamInviteView(p: TeamInviteViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.team.invite')}
      // A task (PEOPLE-20): Close at the start and no tabs; typed words ask before they go.
      onClose={p.onBack}
      dirty={p.email.trim() !== ''}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button
          size="lg"
          disabled={p.offline || p.email.trim() === '' || Boolean(p.unread)}
          onPress={p.onSend}
        >
          {t('app.team.send')}
        </Button>
      }
      overlay={
        p.copied ? (
          <ToastHost
            toasts={[{ id: 'copied', message: t('app.team.copied'), duration: 0 }]}
            onDismiss={() => {}}
            aboveTabs
          />
        ) : undefined
      }
    >
      <TextField
        label={t('app.team.email')}
        value={p.email}
        onChange={p.onEmail}
        onSubmit={p.unread ? undefined : p.onSend}
        placeholder={t('app.team.emailPlaceholder')}
        error={p.unread ? t('app.join.unread', { local: p.unread }) : undefined}
      />
      <RoleChoice role={p.role} onRole={p.onRole} />
      {p.own ? <OwnAddressOffer {...p.own} disabled={p.offline} /> : null}
      {p.link === undefined ? null : (
        <>
          <Text variant="title">{t('app.team.orLink')}</Text>
          <Text color="text-muted">{t('app.team.orLinkBody')}</Text>
          <View style={styles.copyable}>
            <View style={styles.grow}>
              <Figure tone="strong">{p.link}</Figure>
            </View>
            <IconButton icon="copy" label={t('app.team.copy')} onPress={() => p.onCopy?.()} />
          </View>
        </>
      )}
    </PageFrame>
  );
}
