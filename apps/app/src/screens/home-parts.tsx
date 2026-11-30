// Home's own pieces (C-005, look C): the head, the quiet lines beside the next step, the paused line
// and the balance line. HomeView places them in its cards.
import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import { Sep } from '../../../../design/parts/Sep.tsx';
import type { DayPart } from './day-part.ts';

/**
 * The date, then the greeting by the part of her day as the large title ("Good morning, Maya"),
 * with her face at the end of the date's line.
 */
export function HomeHead({
  today,
  name,
  part,
  me,
  workspace,
}: {
  today: string;
  name: string;
  /** Morning, afternoon or evening; left out, the greeting is "Hello" (HOME-05). */
  part?: DayPart;
  me?: { name: string; hue?: number };
  /** The workspace open, for someone in two: its mark and name lead the date's line (C-126). */
  workspace?: string;
}) {
  const t = useT();
  return (
    <View style={styles.head}>
      <View style={styles.dateRow}>
        <View style={[styles.grow, styles.where]}>
          {workspace ? (
            <>
              <Mark name={workspace} size={20} />
              <Text variant="label" weight="semibold" color="text-strong">
                {workspace}
              </Text>
              <Sep />
            </>
          ) : null}
          <Text variant="label" weight="semibold" color="text-muted">
            {today}
          </Text>
        </View>
        <Face {...(me ?? { name })} team size={32} presence ring="surface-canvas" />
      </View>
      <Text variant="heading-1">{t('app.home.hello', { name, part: part ?? 'other' })}</Text>
    </View>
  );
}

/** One quiet caption line inside a card, after its glyph. */
function Line({
  icon,
  color,
  children,
}: {
  icon: IconName;
  color: ColorToken;
  children: ReactNode;
}) {
  return (
    <View style={styles.line}>
      <Icon name={icon} size="sm" color={color} />
      <View style={styles.grow}>{children}</View>
    </View>
  );
}

/**
 * What the next step's card says beside it, each as one quiet line with its glyph: what is done, and
 * a note (sending only to her own address). Each is optional.
 */
export function Notes({ done, note }: { done?: string; note?: string }) {
  return (
    <>
      {done ? (
        <Line icon="circle-check" color="success-solid">
          <Text variant="caption" color="text-muted">
            {done}
          </Text>
        </Line>
      ) : null}
      {note ? (
        <Line icon="info" color="text-muted">
          <Text variant="caption" color="text-muted">
            {note}
          </Text>
        </Line>
      ) : null}
    </>
  );
}

/** Sending is paused: a glyph, one line and its action, never a tinted box (the why is on Results). */
export function PausedLine({
  title,
  action,
  onPress,
}: {
  title: string;
  action: string;
  onPress?: () => void;
}) {
  return (
    <View style={styles.paused}>
      <Icon name="pause" size="md" color="attention-ink" />
      <View style={styles.grow}>
        <Text variant="body-lg" weight="semibold" color="text-strong">
          {title}
        </Text>
      </View>
      <Button size="sm" variant="ghost" onPress={onPress}>
        {action}
      </Button>
    </View>
  );
}

/**
 * What is left to spend, as one quiet line at the foot of a card ("Balance $1.94"); a tap opens the
 * balance. Running low or at zero, the line says so in words beside a glyph.
 */
export function BalanceLine({
  amount,
  level,
  onPress,
  start = false,
}: {
  amount: string;
  level: 'ok' | 'low' | 'zero';
  onPress: () => void;
  /** It leads a line of its own (HOME-04, with Add money after it), rather than ending a card's foot. */
  start?: boolean;
}) {
  const t = useT();
  const label = t('app.balance');
  const hint = level === 'ok' ? undefined : t(`app.balance.hint.${level}`);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={hint ? `${label} ${amount}. ${hint}` : `${label} ${amount}`}
      onPress={onPress}
      style={[styles.balance, start ? styles.atStart : null]}
    >
      {hint ? <Icon name="triangle-alert" size="sm" color="attention-ink" /> : null}
      <Text variant="caption" color="text-muted">
        {label}
      </Text>
      <Figure size="sm" tone="strong">
        {amount}
      </Figure>
      {hint ? (
        <>
          <Sep />
          <Text variant="caption" weight="semibold" color="attention-ink">
            {hint}
          </Text>
        </>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The greeting keeps the cards' start edge (START-19). */
  head: { gap: theme.space['space-1'] },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  where: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  paused: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  balance: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    alignContent: 'center',
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
    marginStart: 'auto',
  },
  atStart: { marginStart: 0 },
}));
