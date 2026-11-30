import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face, type FacePerson } from '../../../../design/components/Face.tsx';

export interface AskCardProps {
  /** Whose move it is about: a face, else a glyph. */
  who?: FacePerson;
  icon?: IconName;
  title: string;
  body?: string;
  cancel: string;
  confirm: string;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * A question in the composer's place before something goes (C-114, C-111): what she should know,
 * in one or two lines, then "Not now" and the way to go ahead. She decides.
 */
export function AskCard(p: AskCardProps) {
  return (
    <View style={styles.ask}>
      <View style={styles.row}>
        {p.who ? (
          <Face {...p.who} size={24} />
        ) : (
          <Icon name={p.icon ?? 'hand'} size="md" color="attention-ink" />
        )}
        <View style={styles.fill}>
          <Text variant="label" weight="semibold" color="text-strong">
            {p.title}
          </Text>
          {p.body ? (
            <Text variant="caption" color="text-body">
              {p.body}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.actions}>
        <Button size="md" variant="ghost" onPress={p.onCancel}>
          {p.cancel}
        </Button>
        <Button size="md" onPress={p.onConfirm}>
          {p.confirm}
        </Button>
      </View>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  ask: {
    gap: theme.space['space-3'],
    padding: theme.space['space-4'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-overlay'],
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  fill: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: theme.space['space-2'],
  },
}));
