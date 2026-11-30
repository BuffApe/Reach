// The person panel's lower half (design/components/ProfileHeader.tsx): a merge to review, then the
// facts as label rows and the tags.
import { Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import type { ProfileHeaderProps } from '../components/ProfileHeader.tsx';
import { reachRadius } from '../reach-tokens.ts';
import { Quiet } from './Quiet.tsx';

/** Maybe the same person as another record: one line in a well, and a quiet button to review it. */
export function Merge({ merge, mergeLabel, onMerge, card }: ProfileHeaderProps) {
  return (
    <View style={styles.well(Boolean(mergeLabel) && !card)}>
      <Icon name="users" size="sm" color="text-muted" />
      <View style={styles.fill}>
        <Text variant="label" weight="regular" color="text-body">
          {merge ?? ''}
        </Text>
      </View>
      {mergeLabel ? <Quiet label={mergeLabel} card={card} onPress={onMerge} /> : null}
    </View>
  );
}

/** The facts as label rows (the label in `text-muted`), then the tags. */
export function Facts({ factsHead, facts, tags }: ProfileHeaderProps) {
  if (!facts?.length && !tags?.length) return null;
  return (
    <View style={styles.section}>
      {factsHead ? (
        <Text variant="caption" weight="semibold" color="text-muted">
          {factsHead}
        </Text>
      ) : null}
      {facts?.map((fact) => (
        <View key={fact.label} style={styles.fact}>
          <View style={styles.factLabel}>
            <Text variant="caption" color="text-muted">
              {fact.label}
            </Text>
          </View>
          <View style={styles.fill}>
            <Text variant="label" weight="regular" color="text-body">
              {fact.value}
            </Text>
          </View>
        </View>
      ))}
      {tags?.length ? (
        <View style={styles.tags}>
          {tags.map((tag) => (
            <View key={tag} style={styles.tag}>
              <Text variant="caption" weight="medium" color="text-body">
                {tag}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** The facts' label column (the comp's person panel, design/looks/c-desk). */
const LABEL = 88;

const styles = StyleSheet.create((theme) => ({
  /** A button's 44 px tap area holds 8 px of the well's padding above and below its drawn shape. */
  well: (button: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingVertical: theme.space[button ? 'space-1' : 'space-3'],
    paddingHorizontal: theme.space['space-3'],
    borderRadius: reachRadius(theme, 'radius-card'),
    backgroundColor: theme.color['surface-sunken'],
  }),
  fill: { flex: 1, minWidth: 0 },
  section: { gap: theme.space['space-2'] },
  fact: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  factLabel: { width: LABEL },
  tags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.space['space-1'],
    paddingTop: theme.space['space-1'],
  },
  tag: {
    height: theme.space['space-6'],
    justifyContent: 'center',
    paddingHorizontal: theme.space['space-2'],
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
}));
