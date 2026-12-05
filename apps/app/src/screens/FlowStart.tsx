import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { type Choice, ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';

/**
 * Where one group of starts comes from (C-136): her list and waitlist, Stripe, or her product. Each
 * start is its plain words over one muted line of where it comes from, in words.
 */
export interface FlowStartGroup {
  id: string;
  label: string;
  options: readonly Choice[];
  /** Where these come from isn't connected: one quiet way to connect it, under the group. */
  connect?: { label: string; onPress: () => void };
}

/** What starts a flow, picked in its first step's sheet (C-136). */
export interface FlowStartSetting {
  groups: readonly FlowStartGroup[];
  /** The start chosen now; none when the flow's start isn't one of these. */
  selected: string;
  onSelect: (id: string) => void;
  /** What the chosen start brings to this flow's emails, in one muted line. */
  brings?: string;
}

/**
 * The start picker (C-136): each group of starts as pick-one rows in the sheet (`ChoiceRows`), the
 * chosen one in ink, never the accent; choosing in one group leaves the others with none chosen. A
 * group whose source isn't connected says so on each row and offers to connect it.
 */
export function FlowStart({ s }: { s: FlowStartSetting }) {
  return (
    <View style={styles.box}>
      {s.groups.map((g) => (
        <View key={g.id} style={styles.group}>
          <Text variant="label" weight="semibold" color="text-strong">
            {g.label}
          </Text>
          <ChoiceRows
            label={g.label}
            options={g.options}
            selected={g.options.some((o) => o.id === s.selected) ? s.selected : undefined}
            onSelect={s.onSelect}
          />
          {g.connect ? (
            <View style={styles.start}>
              <Button variant="ghost" size="sm" onPress={g.connect.onPress}>
                {g.connect.label}
              </Button>
            </View>
          ) : null}
        </View>
      ))}
      {s.brings ? (
        <Text variant="body-sm" color="text-muted">
          {s.brings}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: { gap: theme.space['space-4'] },
  group: { gap: theme.space['space-1'] },
  /**
   * The ghost link's word starts where the rows' words do: past the 20 px radio and the row's 12 px
   * gap, less the ghost's own 12 px padding (its 44 px tap reaches past it).
   */
  start: { alignItems: 'flex-start', paddingStart: theme.space['space-5'] },
}));
