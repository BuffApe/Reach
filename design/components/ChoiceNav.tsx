import { focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from './Card.tsx';

/** One way in: its words, an optional second line, and its glyph (left out for a list of names). */
export interface WayIn {
  id: string;
  label: string;
  sub?: string;
  icon?: IconName;
}

export interface ChoiceNavProps {
  /** Names the group for screen readers. */
  label: string;
  options: readonly WayIn[];
  onSelect: (id: string) => void;
}

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * The ways in, as rows in one white card (polish PC-17): a quiet 32 px tile holding a muted glyph,
 * the title and its muted line, and a chevron at the end. Each row opens the way it names, so
 * nothing stays chosen and nothing is drawn in the accent. Where people come from, which mailbox to
 * forward, a file to choose: never cream tiles, never radios that move on.
 */
export function ChoiceNav(p: ChoiceNavProps) {
  return (
    <Card flush>
      <View role="list" accessibilityLabel={p.label}>
        {p.options.map((o, i) => (
          <Pressable
            key={o.id}
            role="button"
            accessibilityLabel={o.sub ? `${o.label}, ${o.sub}` : o.label}
            onPress={() => p.onSelect(o.id)}
            style={(s: PressState) => [
              styles.row(s.pressed, Boolean(s.hovered), Boolean(o.icon)),
              styles.focus(s.focused),
            ]}
          >
            {o.icon ? (
              <View style={styles.tile}>
                <Icon name={o.icon} size="md" color="text-muted" />
              </View>
            ) : null}
            <View style={styles.words(i === 0)}>
              <View style={styles.grow}>
                <Text weight="semibold" color="text-strong">
                  {o.label}
                </Text>
                {o.sub ? (
                  <Text variant="body-sm" color="text-muted">
                    {o.sub}
                  </Text>
                ) : null}
              </View>
              <Icon name="chevron-right" size="sm" color="text-subtle" />
            </View>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}

/** A sign-in provider Reach offers. */
export type Provider = 'google' | 'apple';

export interface SignInWithProps {
  /** Each provider and its words ("Continue with Apple"), in the order they show. */
  providers: readonly { id: Provider; label: string }[];
  onSelect: (id: Provider) => void;
}

/**
 * Sign in with a provider, as full-width buttons as tall as a large button. Apple's is ink, as
 * Apple asks (black on light, white on dark, its mark in the button's text color); Google's is
 * white with a hairline ring and Google's own colored mark. Neither uses the accent: the email way
 * under them is a ghost.
 */
export function SignInWith(p: SignInWithProps) {
  return (
    <View style={styles.stack}>
      {p.providers.map((o) => {
        const ink = o.id === 'apple';
        return (
          <Pressable
            key={o.id}
            role="button"
            accessibilityLabel={o.label}
            onPress={() => p.onSelect(o.id)}
            style={(s: PressState) => [
              styles.provider(ink, s.pressed, Boolean(s.hovered)),
              styles.focus(s.focused),
            ]}
          >
            <Icon name={o.id} size="md" color={ink ? 'text-inverse' : 'text-strong'} />
            <Text weight="semibold" color={ink ? 'text-inverse' : 'text-strong'}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** With a glyph, at least 64 px, so one-line and two-line ways keep one rhythm; names alone, 44. */
  row: (pressed: boolean, hovered: boolean, glyph: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: glyph ? theme.size['control-sm'] * 2 : theme.size.target,
    paddingStart: theme.space['space-4'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** A quiet tile, never a cream one: the glyph is meta, the words lead. */
  tile: {
    width: theme.size['control-sm'],
    height: theme.size['control-sm'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  /** The hairline runs from where the words start to the card's end, as the comp's lists do. */
  words: (first: boolean) => ({
    flex: 1,
    minWidth: 0,
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    paddingVertical: theme.space['space-3'],
    paddingEnd: theme.space['space-4'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  grow: { flex: 1, minWidth: 0 },
  stack: { gap: theme.space['space-3'] },
  provider: (ink: boolean, pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size['control-lg'],
    paddingHorizontal: theme.space['space-4'],
    borderRadius: theme.radius['radius-control'],
    borderWidth: ink ? 0 : theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: ink
      ? theme.color['surface-inverse']
      : pressed
        ? theme.color['surface-pressed']
        : hovered
          ? theme.color['surface-hover']
          : theme.color['surface-panel'],
    opacity: ink && pressed ? 0.85 : 1,
  }),
}));
