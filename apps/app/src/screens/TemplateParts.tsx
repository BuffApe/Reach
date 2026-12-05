import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text, TextField } from '@buffcore/ui';
import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { VariableChip } from '../../../../design/components/TemplatePicker.tsx';
import { WritingField } from '../../../../design/components/WritingField.tsx';
import { Words } from '../../../../design/recipe/Words.tsx';
import type { TemplateVariable, TemplateVersion } from './TemplateView.tsx';

/**
 * One of the template's words, read as words (SEND-15): each `{variable}` a chip, never raw braces,
 * with no label over it. A tap opens it as the quiet field the composer has; empty, it starts open.
 */
export function WordsField(p: {
  /** Read aloud, never drawn ("Subject", "What it says"). */
  label: string;
  value: string;
  hint: string;
  onChange: (text: string) => void;
  /** The email's body: it grows with her words (`WritingField`). Left out: one line (a subject). */
  multiline?: boolean;
  /** It opens as the field, words and all, as when she is writing in it. */
  open?: boolean;
}) {
  const [editing, setEditing] = useState(p.value === '' || Boolean(p.open));
  if (editing && p.multiline) {
    return (
      <WritingField
        label=""
        value={p.value}
        onChange={p.onChange}
        placeholder={p.hint}
        quiet
        autoFocus={p.value !== '' && !p.open}
      />
    );
  }
  if (editing) {
    return (
      <TextField
        label=""
        value={p.value}
        onChange={p.onChange}
        placeholder={p.hint}
        variant="quiet"
        autoFocus={p.value !== ''}
      />
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={p.label}
      accessibilityHint={p.value}
      onPress={() => setEditing(true)}
      style={({ pressed }) => styles.words(pressed)}
    >
      <Words text={p.value} variant="body" />
    </Pressable>
  );
}

/**
 * The variables in one card: each name and where it comes from. A name is the chip only when it is
 * empty or unknown (SEND-15), its glyph inside it; the sentence about it is said once, under the body.
 */
export function Variables({ variables }: { variables: readonly TemplateVariable[] }) {
  const t = useT();
  return (
    <Card title={t('app.tpl.variables')}>
      {variables.map((v, i) => (
        <View key={v.name} style={styles.row(i === 0)}>
          {v.state === 'filled' ? (
            <Text weight="semibold" color="text-strong">
              {v.name}
            </Text>
          ) : (
            <VariableChip
              name={v.name}
              state={v.state}
              emptyLabel={t('app.tpl.variableEmpty')}
              unknownLabel={t('app.tpl.variableUnknown')}
            />
          )}
          {v.source ? (
            <Text variant="body-sm" color="text-muted">
              {v.source}
            </Text>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

/**
 * The versions, newest first, in one card: the one in use says so as a glyph and a word, and each
 * other has a small "Use this one" at its end (SEND-15), never a chip with a chevron.
 */
export function Versions({
  versions,
  onUse,
}: {
  versions: readonly TemplateVersion[];
  onUse: (n: number) => void;
}) {
  const t = useT();
  return (
    <Card title={t('app.tpl.versions')}>
      {[...versions].reverse().map((v, i) => (
        <View key={v.n} style={[styles.row(i === 0), styles.version]}>
          <View style={styles.grow}>
            <Text weight="semibold" color="text-strong">
              {t('app.tpl.version', { n: v.n })}
            </Text>
            <Text variant="body-sm" color="text-muted">
              {v.at}
            </Text>
          </View>
          {v.current ? (
            <View style={styles.inUse}>
              <Icon name="circle-check" size="sm" color="success-ink" />
              <Text variant="body-sm" color="text-body">
                {t('app.tpl.inUse')}
              </Text>
            </View>
          ) : (
            <Button size="sm" variant="secondary" onPress={() => onUse(v.n)}>
              {t('app.tpl.useThis')}
            </Button>
          )}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** Drawn as the quiet field is, so tapping it to edit moves nothing. */
  words: (pressed: boolean) => ({
    minHeight: theme.size.target,
    justifyContent: 'center',
    paddingVertical: theme.space['space-2'],
    paddingHorizontal: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed ? theme.color['surface-pressed'] : 'transparent',
  }),
  row: (first: boolean) => ({
    gap: theme.space['space-1'],
    paddingTop: first ? 0 : theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  version: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  inUse: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));
