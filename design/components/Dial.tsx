import { Button, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { reachShadow } from '../reach-tokens.ts';

export {
  AiRecordRow,
  type AiRecordRowProps,
  type RecordStatus,
} from '../record/Row.tsx';

/** How much the AI does for a kind of decision. */
export type DialSetting = 'off' | 'suggest' | 'ask' | 'alone';

export interface DialOption {
  id: DialSetting;
  /** The setting in plain words ("Off", "Suggest", "Ask first", "Alone"). */
  label: string;
  /** What it means, in one line, shown for the chosen one. */
  help: string;
  /** It can't be chosen: it comes later ("Later" under it), or the kind is locked (a lock glyph). */
  blocked?: 'later' | 'locked';
  /** The word under a setting that comes later ("Later"). */
  blockedLabel?: string;
}

export interface DialProps {
  /** The kind of decision it governs ("Pricing questions"). */
  label: string;
  options: readonly DialOption[];
  value: DialSetting;
  onChange: (value: DialSetting) => void;
  /** Why a locked kind stops where it does ("Stays with a person: a draft at most"). */
  lockedNote?: string;
  /** What the AI would have done, to help decide ("It would have replied with the pricing page"). */
  hintLabel?: string;
  hint?: string;
  /** The offer to turn it up ("20 of 20 pricing answers approved unchanged"). */
  offer?: string;
  offerAction?: string;
  onOffer?: () => void;
  /** Inside a sheet or a card that is already a box: no box of its own. */
  bare?: boolean;
}

/**
 * One setting: its word (one line on a phone in English; a longer language wraps, never cut), a lock
 * before it, or "Later" under it. The chosen one is lifted out of the well, as look C's Reply and
 * Note are: no check and never the accent (HOME-15, SYS-02).
 */
function Segment({ o, on, onPress }: { o: DialOption; on: boolean; onPress: () => void }) {
  const blocked = Boolean(o.blocked);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={o.blockedLabel ? `${o.label}, ${o.blockedLabel}` : o.label}
      accessibilityState={{ checked: on, disabled: blocked }}
      role="radio"
      aria-checked={on}
      disabled={blocked}
      onPress={onPress}
      style={styles.option(on, blocked)}
    >
      <View style={styles.word}>
        {o.blocked === 'locked' ? <Icon name="lock" size="sm" color="text-disabled" /> : null}
        <View style={styles.shrink}>
          <Text
            variant="label"
            weight={on ? 'semibold' : 'medium'}
            color={blocked ? 'text-disabled' : on ? 'text-strong' : 'text-body'}
            align="center"
          >
            {o.label}
          </Text>
        </View>
      </View>
      {o.blocked === 'later' && o.blockedLabel ? (
        <Text variant="caption" color="text-disabled" align="center">
          {o.blockedLabel}
        </Text>
      ) : null}
    </Pressable>
  );
}

/** The dial: four settings in plain words, the ones that wait or are locked, a hint, the offer. */
export function Dial(p: DialProps) {
  const chosen = p.options.find((o) => o.id === p.value);
  return (
    <View style={p.bare ? styles.bare : styles.box}>
      <Text variant="label" color="text-strong">
        {p.label}
      </Text>
      <View accessibilityRole="radiogroup" style={styles.group}>
        {p.options.map((o) => (
          <Segment key={o.id} o={o} on={o.id === p.value} onPress={() => p.onChange(o.id)} />
        ))}
      </View>
      {chosen ? (
        <Text variant="body-sm" color="text-muted">
          {chosen.help}
        </Text>
      ) : null}
      {p.lockedNote ? (
        <View style={styles.row}>
          <Icon name="lock" size="sm" color="text-muted" />
          <View style={styles.grow}>
            <Text variant="body-sm" color="text-muted">
              {p.lockedNote}
            </Text>
          </View>
        </View>
      ) : null}
      {p.hint ? (
        <View style={styles.hint}>
          {p.hintLabel ? (
            <Text variant="caption" color="text-muted">
              {p.hintLabel}
            </Text>
          ) : null}
          <Text variant="body-sm">{p.hint}</Text>
        </View>
      ) : null}
      {p.offer ? (
        <View style={styles.offer}>
          <Text variant="body-sm" color="text-strong">
            {p.offer}
          </Text>
          {p.offerAction ? (
            <Button variant="secondary" size="lg" onPress={p.onOffer}>
              {p.offerAction}
            </Button>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: {
    gap: theme.space['space-3'],
    padding: theme.space['space-4'],
    borderRadius: theme.radius['radius-panel'],
    borderWidth: theme.border['border-width-panel'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-panel'],
  },
  bare: { gap: theme.space['space-3'] },
  /** Look C's well, as the composer's Reply and Note: 2 px around the settings and between them. */
  group: {
    flexDirection: 'row',
    gap: theme.space['space-1'] / 2,
    padding: theme.space['space-1'] / 2,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  option: (on: boolean, blocked: boolean) => ({
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-1'],
    borderRadius: theme.radius['radius-sm'],
    backgroundColor: on && !blocked ? theme.color['surface-panel'] : 'transparent',
    boxShadow: on && !blocked ? reachShadow(theme, 'shadow-raised') : 'none',
  }),
  /** The lock beside the word, on its line; the word gives way first and wraps. */
  word: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    maxWidth: '100%',
    gap: theme.space['space-1'],
  },
  shrink: { flexShrink: 1, minWidth: 0 },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-2'],
  },
  grow: { flex: 1, minWidth: 0 },
  hint: {
    gap: theme.space['space-1'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  offer: {
    gap: theme.space['space-2'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['brand-border'],
    backgroundColor: theme.color['brand-tint'],
  },
}));
