import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { type CopyState, useBytes, useDay } from './privacy-types.ts';

export interface PrivacyCopyProps {
  copy: CopyState;
  /** Where we write when it is ready: the asker's own address. */
  email: string;
  /** The account Owner's first name: only they download a copy in the app. */
  owner: string;
  timeZone?: string;
  now?: string;
  offline?: boolean;
  /** Left out, the copy only says where it stands: someone else asks for it (a teammate looking). */
  onCopy?: () => void;
  onDownload?: () => void;
  onSignIn?: () => void;
}

/** Each state's glyph, in a status color with its words beside it, never color alone. */
const GLYPH: Record<CopyState['status'], { icon: IconName; ink: ColorToken } | null> = {
  none: null,
  waiting: { icon: 'loader-circle', ink: 'text-muted' },
  ready: { icon: 'circle-check', ink: 'success-ink' },
  expired: { icon: 'clock', ink: 'text-muted' },
  failed: { icon: 'circle-alert', ink: 'error-ink' },
  'sign-in': { icon: 'lock', ink: 'text-muted' },
};

/** Where the copy stands, in words. */
function useLine(p: PrivacyCopyProps): { line?: string; meta?: string } {
  const t = useT();
  const day = useDay(p.timeZone, p.now);
  const size = useBytes();
  const c = p.copy;
  switch (c.status) {
    case 'none':
      return {};
    case 'waiting':
      return { line: t('app.privacy.copy.waiting', { email: p.email }) };
    case 'ready':
      return {
        line: t('app.privacy.copy.ready', { date: day(c.expiresAt) }),
        meta:
          c.bytes === undefined
            ? t('app.privacy.copy.metaNoSize', { date: day(c.madeAt) })
            : t('app.privacy.copy.meta', { size: size(c.bytes), date: day(c.madeAt) }),
      };
    case 'expired':
      return {
        line: t(c.forgot ? 'app.privacy.copy.forgot' : 'app.privacy.copy.expired', {
          date: day(c.endedAt),
        }),
      };
    case 'failed':
      return { line: t('app.privacy.copy.failed') };
    case 'sign-in':
      return { line: t('app.privacy.signIn') };
  }
}

/** The one button the copy's state offers: make it, download it, make a new one, retry, sign in. */
function Action(p: PrivacyCopyProps) {
  const t = useT();
  const s = p.copy.status;
  if (s === 'waiting') return null;
  const press = s === 'ready' ? p.onDownload : s === 'sign-in' ? p.onSignIn : p.onCopy;
  if (!press) return null;
  const label = {
    none: 'app.privacy.copy.make',
    ready: 'app.privacy.copy.download',
    expired: 'app.privacy.copy.again',
    failed: 'app.privacy.copy.retry',
    'sign-in': 'app.privacy.signInAction',
  }[s];
  return (
    <View style={styles.action}>
      <Button
        variant="secondary"
        icon={s === 'ready' ? 'download' : undefined}
        disabled={p.offline}
        onPress={press}
      >
        {t(label)}
      </Button>
    </View>
  );
}

/**
 * A copy, of the workspace or of one person (C-042, BuffCore's export): where it stands as one
 * line with its glyph (being made, ready until a day with its size and the day it was made, ended,
 * failed, sign in again), then the one button that state offers. A ready one says who can open
 * it: the Owner in the app, and Reach's staff from Reach's console, every opening recorded.
 */
export function PrivacyCopy(p: PrivacyCopyProps) {
  const t = useT();
  const { line, meta } = useLine(p);
  const glyph = GLYPH[p.copy.status];
  return (
    <>
      {line && glyph ? (
        <View style={styles.line}>
          <Icon name={glyph.icon} size="sm" color={glyph.ink} />
          <View style={styles.grow}>
            <Text
              variant="body-sm"
              weight={p.copy.status === 'ready' ? 'semibold' : 'regular'}
              color="text-strong"
            >
              {line}
            </Text>
            {meta ? (
              <Text variant="caption" color="text-muted" tabular>
                {meta}
              </Text>
            ) : null}
          </View>
        </View>
      ) : null}
      <Action {...p} />
      {p.copy.status === 'ready' ? (
        <View style={styles.who}>
          <Text variant="caption" color="text-muted">
            {t('app.privacy.copy.who', { first: p.owner })}
          </Text>
          <Text variant="caption" color="text-muted">
            {t('app.privacy.copy.staff')}
          </Text>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  action: { alignItems: 'flex-start' },
  who: { gap: theme.space['space-1'] },
}));
