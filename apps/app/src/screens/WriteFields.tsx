import { useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, Text, TextField } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Face } from '../../../../design/components/Face.tsx';
import type { WriteField, WriteRecipient, WriteViewProps } from './write-types.ts';

/** What a line of people needs: who is on each line, the line she types in, and whom she might mean. */
export type WhoProps = Pick<
  WriteViewProps,
  | 'to'
  | 'cc'
  | 'bcc'
  | 'field'
  | 'typed'
  | 'suggestions'
  | 'onType'
  | 'onAdd'
  | 'onRemove'
  | 'onField'
>;

/** One line of the head: its word at the start ("To"), what it holds, and an action at the end. */
function Line(p: { word: string; first?: boolean; children: ReactNode; end?: ReactNode }) {
  return (
    <View style={styles.line(Boolean(p.first))}>
      <View style={styles.word}>
        <Text variant="label" color="text-muted">
          {p.word}
        </Text>
      </View>
      <View style={styles.fill}>{p.children}</View>
      {p.end}
    </View>
  );
}

/** Someone it goes to, as a face and a name (or the address); a tap takes them off. */
function Chip({ r, onRemove }: { r: WriteRecipient; onRemove: () => void }) {
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('app.write.remove', { name: r.label })}
      onPress={onRemove}
      style={(s: { pressed: boolean; focused?: boolean }) => [styles.chip, styles.focus(s.focused)]}
    >
      {r.person ? <Face {...r.person} size={20} ring="surface-sunken" /> : null}
      <View style={styles.shrink}>
        <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
          {r.label}
        </Text>
      </View>
      {r.isNew ? (
        <Text variant="caption" color="text-muted">
          {t('app.write.new')}
        </Text>
      ) : null}
      {r.stopped ? <Icon name="hand" size="sm" color="attention-ink" /> : null}
      <Icon name="x" size="sm" color="text-muted" />
    </Pressable>
  );
}

/** Whom she might mean: her people by face and name, or the address she typed, new to them. */
function Suggestions(p: WhoProps) {
  const t = useT();
  if (p.suggestions.length === 0) return null;
  return (
    <View style={styles.found}>
      {p.suggestions.map((r) => (
        <Pressable
          key={r.key}
          accessibilityRole="button"
          accessibilityLabel={r.isNew ? `${r.label}, ${t('app.write.newPerson')}` : r.label}
          onPress={() => p.onAdd(r.key)}
          style={(s: { pressed: boolean; hovered?: boolean; focused?: boolean }) => [
            styles.pick(s.pressed || Boolean(s.hovered)),
            styles.focus(s.focused),
          ]}
        >
          {r.person ? (
            <Face {...r.person} size={24} />
          ) : (
            <Icon name="user-plus" size="md" color="text-muted" />
          )}
          <View style={styles.fill}>
            <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
              {r.label}
            </Text>
            {r.isNew ? (
              <Text variant="caption" color="text-muted">
                {t('app.write.newPerson')}
              </Text>
            ) : null}
          </View>
        </Pressable>
      ))}
    </View>
  );
}

/** To, Cc or Bcc: who is on it, and, in the line she is in, the field for a name or an address. */
export function Who(p: WhoProps & { line: WriteField; first?: boolean; end?: ReactNode }) {
  const t = useT();
  const here = p.field === p.line;
  return (
    <>
      <Line word={t(`app.write.${p.line}`)} first={p.first} end={p.end}>
        {p[p.line].length > 0 ? (
          <View style={styles.chips}>
            {p[p.line].map((r) => (
              <Chip key={r.key} r={r} onRemove={() => p.onRemove(p.line, r.key)} />
            ))}
          </View>
        ) : null}
        {here ? (
          <TextField
            label=""
            value={p.typed}
            onChange={p.onType}
            onSubmit={() => (p.typed.trim() ? p.onAdd(p.typed) : undefined)}
            placeholder={t(p[p.line].length > 0 ? 'app.write.typeMore' : 'app.write.typeHint')}
          />
        ) : p[p.line].length === 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(`app.write.${p.line}`)}
            onPress={() => p.onField(p.line)}
            style={(s: { pressed: boolean; focused?: boolean }) => [
              styles.empty,
              styles.focus(s.focused),
            ]}
          >
            <Text color="text-muted">{t('app.write.typeHint')}</Text>
          </Pressable>
        ) : null}
        {p.line === 'bcc' ? (
          <Text variant="caption" color="text-muted">
            {t('app.write.bccNote')}
          </Text>
        ) : null}
      </Line>
      {here ? <Suggestions {...p} /> : null}
    </>
  );
}

/** From: the address it goes from, with its owner's face; a tap offers the others. */
function From(p: WriteViewProps) {
  const t = useT();
  const as = p.from.kind === 'as' && p.from.owner;
  return (
    <Line word={t('app.write.from')} first>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${t('app.write.from')} ${p.from.address}`}
        accessibilityState={{ expanded: p.sheet === 'from' }}
        onPress={() => p.onSheet('from')}
        style={(s: { pressed: boolean; focused?: boolean }) => [
          styles.from(p.sheet === 'from'),
          styles.focus(s.focused),
        ]}
      >
        <Face {...p.fromWho} size={20} />
        <View style={styles.shrink}>
          <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
            {p.from.address}
          </Text>
        </View>
        <Icon name="chevron-down" size="sm" color="text-muted" />
      </Pressable>
      {as ? (
        <Text variant="caption" color="text-body">
          {t('app.write.asNote', { name: p.from.owner ?? '', until: p.from.until ?? 'none' })}
        </Text>
      ) : null}
    </Line>
  );
}

/**
 * The new email's lines (C-111): From, then To with "Cc and Bcc" at its end, then Cc and Bcc once
 * open, split by hairlines. Each line is its word and what it holds, never a label over a field.
 */
export function WriteFields(p: WriteViewProps) {
  const t = useT();
  const copies = p.copies ? null : (
    <Button size="sm" variant="ghost" onPress={p.onCopies}>
      {t('app.write.copies')}
    </Button>
  );
  return (
    <View>
      <From {...p} />
      <Who {...p} line="to" end={copies} />
      {p.copies ? <Who {...p} line="cc" /> : null}
      {p.copies ? <Who {...p} line="bcc" /> : null}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** Its word and its end sit by the line's first row, as what it holds grows under it. */
  line: (first: boolean) => ({
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    paddingVertical: theme.space['space-1'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  /** The line's word takes the same room on every line, so what they hold lines up. */
  word: { width: 40, minHeight: theme.size.target, justifyContent: 'center' },
  fill: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  shrink: { flexShrink: 1, minWidth: 0 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-1'] },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    maxWidth: '100%',
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.color['surface-sunken'],
  },
  empty: {
    justifyContent: 'center',
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
  },
  /** Its sheet open: the line shows which control it came from. */
  from: (open: boolean) => ({
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    alignSelf: 'flex-start' as const,
    gap: theme.space['space-2'],
    maxWidth: '100%' as const,
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: open ? theme.color['surface-hover'] : undefined,
  }),
  /** Under the line, past its word: whom she might mean. */
  found: { gap: theme.space['space-1'], paddingStart: theme.space['space-12'] },
  pick: (hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: theme.size.target,
    paddingHorizontal: theme.space['space-2'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: hovered ? theme.color['surface-hover'] : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
}));
