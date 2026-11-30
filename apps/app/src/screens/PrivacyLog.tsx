import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { type RequestRow, useDay } from './privacy-types.ts';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/** A status as a glyph and a short word at the row's end: never a chip, never color alone. */
const STATUS: Record<RequestRow['status'], { icon: IconName; ink: ColorToken }> = {
  waiting: { icon: 'clock', ink: 'text-muted' },
  ready: { icon: 'circle-check', ink: 'success-ink' },
  expired: { icon: 'minus', ink: 'text-muted' },
  failed: { icon: 'circle-alert', ink: 'error-ink' },
  done: { icon: 'check', ink: 'text-strong' },
  cancelled: { icon: 'rotate-ccw', ink: 'text-muted' },
};

/** What the row is, in words: whose copy, who is being forgotten, or someone forgotten. */
function useWhat() {
  const t = useT();
  return (r: RequestRow): string => {
    if (r.what === 'workspace') return t('app.privacy.log.workspace');
    if (r.what === 'copy') {
      return r.name
        ? t('app.privacy.log.copy', { name: r.name })
        : t('app.privacy.log.copyNameless');
    }
    if (!r.name || r.status === 'done') return t('app.privacy.log.forgotten');
    return t(r.status === 'cancelled' ? 'app.privacy.log.kept' : 'app.privacy.log.forgetting', {
      name: r.name,
    });
  };
}

/** Where it stands, in a word or two. */
function useStatus(timeZone?: string, now?: string) {
  const t = useT();
  const day = useDay(timeZone, now);
  return (r: RequestRow): string => {
    if (r.what !== 'forget') {
      return t(
        r.status === 'waiting' ? 'app.privacy.status.making' : `app.privacy.status.${r.status}`,
      );
    }
    if (r.status === 'waiting') {
      return t('app.privacy.status.hold', { date: day(r.holdUntil ?? r.at) });
    }
    return t(r.status === 'failed' ? 'app.privacy.status.retry' : `app.privacy.status.${r.status}`);
  };
}

/** One request: who on the team asked (their face), what it is, when, and where it stands. */
function Row(p: {
  r: RequestRow;
  first: boolean;
  timeZone?: string;
  now?: string;
  onOpen?: (id: string) => void;
}) {
  const t = useT();
  const what = useWhat();
  const status = useStatus(p.timeZone, p.now);
  const day = useDay(p.timeZone, p.now);
  const r = p.r;
  const meta =
    r.removed === undefined
      ? t('app.privacy.log.meta', { who: r.by.first, date: day(r.at) })
      : t('app.privacy.log.removed', { who: r.by.first, date: day(r.at), count: r.removed });
  const open = r.opens && p.onOpen ? () => p.onOpen?.(r.id) : undefined;
  const look = STATUS[r.status];
  return (
    <Pressable
      accessibilityRole={open ? 'button' : undefined}
      disabled={!open}
      onPress={open}
      style={(s: PressState) => [
        styles.row(Boolean(open && s.pressed), Boolean(open && s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.face}>
        <Face size={32} team name={r.by.name} hue={r.by.hue} />
      </View>
      <View style={styles.words(p.first)}>
        <View style={styles.grow}>
          <Text variant="body-sm" weight="semibold" color="text-strong">
            {what(r)}
          </Text>
          <Text variant="caption" color="text-muted" tabular>
            {meta}
          </Text>
        </View>
        <View style={styles.status}>
          <Icon name={look.icon} size="sm" color={look.ink} />
          <Text variant="caption" weight="medium" color="text-body" tabular>
            {status(r)}
          </Text>
        </View>
        {open ? <Icon name="chevron-right" size="sm" color="text-muted" /> : null}
      </View>
    </Pressable>
  );
}

export interface PrivacyLogProps {
  requests: readonly RequestRow[];
  timeZone?: string;
  now?: string;
  onOpen?: (id: string) => void;
}

/** The requests, newest first, in one white card; nothing yet says so in one line. */
export function PrivacyLog(p: PrivacyLogProps) {
  const t = useT();
  return (
    <Card title={t('app.privacy.log')}>
      {p.requests.length === 0 ? (
        <Text variant="body-sm" color="text-muted">
          {t('app.privacy.log.none')}
        </Text>
      ) : (
        <View style={styles.rows}>
          {p.requests.map((r, i) => (
            <Row
              key={r.id}
              r={r}
              first={i === 0}
              timeZone={p.timeZone}
              now={p.now}
              onOpen={p.onOpen}
            />
          ))}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The rows' own padding meets the card's: only their hairlines between them. */
  rows: { marginVertical: -theme.space['space-2'] },
  row: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  face: { justifyContent: 'center' },
  /** The hairline runs from where the words start. */
  words: (first: boolean) => ({
    flex: 1,
    minWidth: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  status: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));
