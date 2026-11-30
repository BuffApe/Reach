import { useT } from '@buffcore/i18n/react';
import { focusRing, Icon, type IconName, Text } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import type { UpdateViewProps } from './UpdateView.tsx';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * One line of the update's head, as a new email's are: its word at the start ("To"), what it
 * holds, and a glyph that says a tap opens it (down: its choices open under it; on: another
 * screen). What it opens shows under the line.
 */
function HeadLine(p: {
  word: string;
  value: string;
  /** Read aloud for the line ("Who gets it"). */
  name: string;
  first?: boolean;
  glyph: IconName;
  open?: boolean;
  onPress?: () => void;
  children?: ReactNode;
}) {
  return (
    <View style={styles.line(Boolean(p.first))}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${p.name}: ${p.value}`}
        accessibilityState={{ expanded: p.open }}
        disabled={!p.onPress}
        onPress={p.onPress}
        style={(s: PressState) => [
          styles.row(s.pressed || Boolean(s.hovered) || Boolean(p.open)),
          styles.focus(s.focused),
        ]}
      >
        <View style={styles.word}>
          <Text variant="label" color="text-muted">
            {p.word}
          </Text>
        </View>
        <View style={styles.value}>
          <Text variant="label" weight="semibold" color="text-strong">
            {p.value}
          </Text>
        </View>
        {p.onPress ? <Icon name={p.glyph} size="sm" color="text-muted" /> : null}
      </Pressable>
      {p.children ? <View style={styles.under}>{p.children}</View> : null}
    </View>
  );
}

/**
 * The update's head (SEND-01): To, When and From, each a word, what it holds and a tap. Who opens
 * the people by name; When and From open their choices under them, When with when it starts and
 * ends and where the time zones came from.
 */
export function UpdateHead(p: UpdateViewProps) {
  const t = useT();
  const [open, setOpen] = useState<'when' | 'line' | null>(null);
  const toggle = (part: 'when' | 'line') => setOpen(open === part ? null : part);
  const glyph = (part: 'when' | 'line') => (open === part ? 'chevron-up' : 'chevron-down');
  return (
    // Its lines are split by hairlines with no gap, as a new email's are.
    <View>
      <HeadLine
        first
        word={t('app.update.to')}
        name={t('app.update.who')}
        value={p.who}
        glyph="chevron-right"
        onPress={p.onWho}
      />
      <HeadLine
        word={t('app.update.when')}
        name={t('app.update.when')}
        value={p.when}
        glyph={glyph('when')}
        open={open === 'when'}
        onPress={p.whenOptions ? () => toggle('when') : undefined}
      >
        {open === 'when' && p.whenOptions ? (
          <>
            <ChoiceRows
              label={t('app.update.when')}
              options={p.whenOptions}
              selected={p.whenValue}
              onSelect={(id) => p.onWhen(id === 'now' ? 'now' : 'later')}
            />
            {[p.span, p.zones].map((line) =>
              line ? (
                <Text key={line} variant="caption" color="text-muted">
                  {line}
                </Text>
              ) : null,
            )}
          </>
        ) : null}
      </HeadLine>
      <HeadLine
        word={t('app.update.from')}
        name={t('app.update.line')}
        value={p.how}
        glyph={glyph('line')}
        open={open === 'line'}
        onPress={p.lines && p.onLine ? () => toggle('line') : undefined}
      >
        {open === 'line' && p.lines && p.onLine ? (
          <ChoiceRows
            label={t('app.update.line')}
            options={p.lines}
            selected={p.line}
            onSelect={(id) => {
              p.onLine?.(id);
              setOpen(null);
            }}
          />
        ) : null}
      </HeadLine>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** Lines are split by hairlines, as the subject's are. */
  line: (first: boolean) => ({
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  row: (lit: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-1'],
    paddingHorizontal: theme.space['space-1'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: lit ? theme.color['surface-hover'] : 'transparent',
  }),
  /** The line's word takes the same room on every line, so what they hold lines up. */
  word: { width: theme.space['space-12'] },
  value: { flex: 1, minWidth: 0 },
  /** What the line opens, past its word. */
  under: {
    gap: theme.space['space-2'],
    paddingTop: theme.space['space-1'],
    paddingBottom: theme.space['space-3'],
    paddingStart: theme.space['space-12'] + theme.space['space-3'],
  },
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
