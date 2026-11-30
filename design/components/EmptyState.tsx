import { Button, Icon, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

export interface EmptyStateProps {
  icon: IconName;
  /** Says what is not here yet, in plain words. */
  title: string;
  /** Says what to do next, in one or two short sentences. */
  body: string;
  /** The one thing to do; a verb. Omit when there is nothing to do yet. */
  actionLabel?: string;
  onAction?: () => void;
}

/**
 * A screen with nothing on it yet: what is missing, what to do, one button. It sits on Card's
 * surface (white, `shadow-panel`, no drawn border), its glyph muted on a sunken disc: never the
 * accent as decoration.
 */
export function EmptyState({ icon, title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.box}>
      <View style={styles.mark}>
        <Icon name={icon} size="lg" color="text-muted" />
      </View>
      <Text variant="title" align="center">
        {title}
      </Text>
      <Text color="text-muted" align="center">
        {body}
      </Text>
      {actionLabel ? (
        <Button size="lg" fullWidth onPress={onAction}>
          {actionLabel}
        </Button>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: {
    alignItems: 'center',
    gap: theme.space['space-3'],
    padding: theme.space['space-6'],
    borderRadius: theme.radius['radius-panel'],
    backgroundColor: theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-panel'],
  },
  mark: {
    width: theme.size['control-xl'],
    height: theme.size['control-xl'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.color['surface-sunken'],
    marginBottom: theme.space['space-2'],
  },
}));
