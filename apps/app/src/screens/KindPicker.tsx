import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, Sheet, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';

/** What a person is to the business, as their screen shows it and changes it (C-115). */
export interface PersonKind {
  /** Their kind's id (`new` while nobody has picked one) and its word. */
  id: string;
  label: string;
  /** Every kind to pick from, in the picker's order. */
  options: readonly { id: string; label: string }[];
  /** The kinds are open, to pick one. */
  picking?: boolean;
  /** The AI's suggestion while they are New: the kind, its word, and why, in the AI's own words. */
  suggestion?: { id: string; kind: string; label: string; why: string };
  /** Just changed, to this word: the toast says so, with Undo. */
  changed?: string;
}

export interface KindProps {
  name: string;
  kind: PersonKind;
  offline?: boolean;
  /** A Watcher reads (C-125): the kind is only the word, and no suggestion asks them. */
  readOnly?: boolean;
  onPick: (open: boolean) => void;
  onKind: (kind: string) => void;
  onDecline: (id: string) => void;
}

/**
 * What they are, as one quiet line under their name ("Investor · Harbor Lane Capital"): their kind
 * first, which opens every kind in one tap, then their tags. Its tap area reaches past the line
 * without making it taller. Offline, or for a Watcher, the kind is only the word: nothing can change.
 */
export function KindLine(p: { kind?: KindProps; rest?: string }) {
  const t = useT();
  const k = p.kind;
  const word = k ? (
    <Text weight="medium" color="text-body">
      {k.kind.label}
    </Text>
  ) : null;
  return (
    <View style={styles.kindLine}>
      {k && !k.offline && !k.readOnly ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('app.kind.change', { kind: k.kind.label })}
          accessibilityState={{ expanded: Boolean(k.kind.picking) }}
          onPress={() => k.onPick(true)}
          style={(s: { pressed: boolean; focused?: boolean }) => [
            styles.tap,
            styles.focus(s.focused),
          ]}
        >
          {word}
          <Icon name="chevron-down" size="sm" color="text-muted" />
        </Pressable>
      ) : (
        word
      )}
      {k && p.rest ? <Text color="text-muted">·</Text> : null}
      {p.rest ? <Text color="text-muted">{p.rest}</Text> : null}
    </View>
  );
}

/** The kinds to pick from as quiet rows, Reach's suggestion marked, with what a kind changes. */
export function KindSheet(p: KindProps) {
  const t = useT();
  return (
    <Sheet
      open={Boolean(p.kind.picking)}
      title={t('app.kind.sheetTitle', { name: p.name })}
      onClose={() => p.onPick(false)}
      closeLabel={t('app.kind.close')}
    >
      <Text color="text-muted">{t('app.kind.sheetBody')}</Text>
      <ChoiceRows
        label={t('app.kind.sheetTitle', { name: p.name })}
        options={p.kind.options.map((o) =>
          o.id === p.kind.suggestion?.kind ? { ...o, sub: t('app.kind.suggested') } : o,
        )}
        selected={p.kind.id}
        onSelect={p.onKind}
      />
    </Sheet>
  );
}

/** The AI's suggestion, waiting on a member: it never sets a kind on its own. */
export function KindSuggestion(p: KindProps) {
  const t = useT();
  const s = p.kind.suggestion;
  if (!s || p.readOnly) return null;
  return (
    <Card title={t('app.kind.suggests', { kind: s.label })}>
      <View style={styles.body}>
        <Text color="text-body">{s.why}</Text>
        {p.offline ? (
          <Text variant="body-sm" color="text-muted">
            {t('app.kind.offline')}
          </Text>
        ) : (
          <View style={styles.actions}>
            <Button onPress={() => p.onKind(s.kind)}>
              {t('app.kind.accept', { kind: s.label })}
            </Button>
            <Button variant="ghost" onPress={() => p.onDecline(s.id)}>
              {t('app.kind.decline')}
            </Button>
          </View>
        )}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  kindLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: theme.space['space-1'],
  },
  /** A 44 px tap area round the word and its chevron, laid over the line's own height. */
  tap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-1'],
    minHeight: theme.size.target,
    marginVertical: (theme.lineHeight['line-height-body'] - theme.size.target) / 2,
    paddingEnd: theme.space['space-1'],
    borderRadius: theme.radius['radius-control'],
  },
  focus: (focused?: boolean) => focusRing(theme, focused),
  body: { gap: theme.space['space-3'] },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-2'] },
}));
