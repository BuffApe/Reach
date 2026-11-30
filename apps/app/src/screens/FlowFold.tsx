import { useT } from '@buffcore/i18n/react';
import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { type Fact, FactRows } from '../../../../design/components/FactRows.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { Head } from './PlaybookFold.tsx';

/**
 * What a flow did, as a playbook's numbers are (SEND-03): the counts as one figure line in a card,
 * then "See who is in it". "Since it went on" heads it while it runs.
 */
export function FlowSince({
  counts,
  on,
  desk = false,
  onPeople,
}: {
  counts: string;
  on: boolean;
  /** In a desk pane its head is a label, over the pane's rows (DESIGN.md, Card). */
  desk?: boolean;
  onPeople: () => void;
}) {
  const t = useT();
  return (
    <View style={styles.since}>
      {on ? <Head desk={desk}>{t('app.playbook.numbers')}</Head> : null}
      <Card>
        <Figure tone="strong">{counts}</Figure>
        <View style={styles.link}>
          <Button size="sm" variant="ghost" onPress={onPeople}>
            {t('app.flows.seeWho')}
          </Button>
        </View>
      </Card>
    </View>
  );
}

/**
 * The rest of a flow, behind one line until she asks, then as fact rows in one card. A template's
 * "How this email works" folds the same way, under its own words.
 */
export function FlowFold({ facts, label }: { facts: readonly Fact[]; label?: string }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const icon: IconName = open ? 'chevron-up' : 'chevron-down';
  const closed = label ?? t('app.flows.more');
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => styles.fold(pressed)}
      >
        <View style={styles.grow}>
          <Text weight="medium" color="text-body">
            {open ? t('app.flows.less') : closed}
          </Text>
        </View>
        <Icon name={icon} size="sm" color="text-muted" />
      </Pressable>
      {open ? (
        <Card>
          <FactRows facts={facts} />
        </Card>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  since: { gap: theme.space['space-2'] },
  /** The ghost's word keeps the figure's start edge. */
  link: { flexDirection: 'row', marginStart: -theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  fold: (pressed: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
}));
