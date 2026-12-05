import { useLocale, useT } from '@buffcore/i18n/react';
import { focusRing, Icon, Text } from '@buffcore/ui';
import { useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';

/** How long a copy button shows its check after a tap, in place of a toast. */
const COPIED_MS = 2000;

/** A record's type, name and value, exactly as they are pasted. */
export interface RecordText {
  type: string;
  name: string;
  /** Exactly what to paste; left out when it is her provider's own, and `hint` says where it is. */
  value?: string;
  hint?: string;
  /** An MX record's priority, shown apart: most hosts have a field of its own for it. */
  priority?: number;
}

/**
 * Copies a name or a value. A route answers a promise of whether the device could copy it; a
 * scene answers nothing, and its check shows at once.
 */
export type Copy = (text: string) => unknown;

/**
 * Copy, as a quiet 16 px glyph in a 44 px button: after a copy it turns into a check for two
 * seconds, so no toast covers the page (START-14).
 */
export function CopyButton(p: { label: string; done?: boolean; onPress: () => unknown }) {
  const [tapped, setTapped] = useState(false);
  useEffect(() => {
    if (!tapped) return;
    const timer = setTimeout(() => setTapped(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [tapped]);
  const done = tapped || p.done;
  return (
    <Pressable
      role="button"
      accessibilityLabel={p.label}
      onPress={() => {
        const copying = p.onPress();
        // The check only once it was copied: a device that can't copy shows none.
        if (copying instanceof Promise) void copying.then((ok) => setTapped(ok === true));
        else setTapped(true);
      }}
      style={(s: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
        styles.copy(s.pressed, Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <Icon name={done ? 'check' : 'copy'} size="sm" color={done ? 'success-ink' : 'text-muted'} />
    </Pressable>
  );
}

/**
 * A name or a value, exactly as it is, on one line cut at the end, with a button that copies all
 * of it.
 */
function Line(p: {
  text: string;
  strong?: boolean;
  label: string;
  copied?: string;
  onCopy?: Copy;
}) {
  return (
    <View style={styles.line}>
      <View style={styles.grow}>
        <Figure mono oneLine size="sm" tone={p.strong ? 'strong' : 'body'}>
          {p.text}
        </Figure>
      </View>
      <CopyButton label={p.label} done={p.copied === p.text} onPress={() => p.onCopy?.(p.text)} />
    </View>
  );
}

export type Labels = { nameLabel: string; valueLabel: string; copied?: string };

/** One record's lines inside a well: its type, its name and its value, each name and value with Copy. */
export function RecordLines(p: RecordText & Labels & { onCopy?: Copy }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <View style={styles.record}>
      <View style={styles.type}>
        <Figure mono tone="muted" size="sm">
          {p.type}
        </Figure>
      </View>
      <View style={styles.grow}>
        <Line text={p.name} label={p.nameLabel} copied={p.copied} onCopy={p.onCopy} />
        {p.value ? (
          <Line text={p.value} strong label={p.valueLabel} copied={p.copied} onCopy={p.onCopy} />
        ) : (
          <View style={styles.line}>
            <Text variant="body-sm" color="text-muted">
              {p.hint}
            </Text>
          </View>
        )}
        {p.priority === undefined ? null : (
          <View style={styles.line}>
            <Text variant="body-sm" color="text-muted">
              {t('app.domain.priority', { n: new Intl.NumberFormat(locale).format(p.priority) })}
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

/**
 * One sunken well with a record's type, its name and its value, each with Copy; an MX's priority
 * apart under the value, never in what is copied.
 */
export function RecordWell(p: RecordText & Labels & { onCopy?: Copy }) {
  return (
    <View style={styles.well}>
      <RecordLines {...p} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  grow: { flex: 1, minWidth: 0 },
  /** A well inside the card: sunken, a hairline ring, radius 10 and no shadow (DESIGN, depth). */
  well: {
    gap: theme.space['space-1'],
    paddingVertical: theme.space['space-1'],
    paddingStart: theme.space['space-3'],
    // The copy glyph sits inside its 44 px button: that room is the well's edge.
    paddingEnd: 0,
    borderRadius: reachRadius(theme, 'radius-card'),
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-hairline'],
    backgroundColor: theme.color['surface-sunken'],
  },
  record: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  type: {
    minWidth: theme.size['control-sm'] + theme.space['space-3'],
    height: theme.size.target,
    justifyContent: 'center',
  },
  /** Each name and value on a line as tall as its copy button's 44 px tap. */
  line: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
  },
  copy: (pressed: boolean, hovered: boolean) => ({
    width: theme.size.target,
    height: theme.size.target,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
