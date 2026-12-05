import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text, TextField } from '@buffcore/ui';
import { useState } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { VariableChip } from '../../../../design/components/TemplatePicker.tsx';
import type { TemplateViewProps } from './TemplateView.tsx';

/**
 * Add a variable (C-135): a quiet "+ Add a variable" under her words opens a sheet (a bottom sheet
 * on a phone, a dialog on a computer) of what can fill one: what starts the email first, the
 * person's fields, her business, then what her product sent in other events under a line saying an
 * email using one would wait; each name over an example value. A tap adds it to her words and
 * closes the sheet.
 */
export function AddVariable({ p }: { p: TemplateViewProps }) {
  const t = useT();
  const [open, setOpen] = useState(Boolean(p.picking));
  if (!p.picker || !p.onInsert) return null;
  const insert = p.onInsert;
  return (
    <>
      <View style={styles.add}>
        <Button variant="ghost" size="sm" icon="plus" onPress={() => setOpen(true)}>
          {t('app.tpl.picker.add')}
        </Button>
      </View>
      <Sheet
        open={open}
        title={t('app.tpl.picker.title')}
        onClose={() => setOpen(false)}
        closeLabel={t('app.tpl.picker.close')}
        placement="auto"
      >
        <Text variant="body-sm" color="text-muted">
          {t('app.tpl.picker.body')}
        </Text>
        {p.picker
          .filter((g) => g.items.length > 0)
          .map((g) => (
            <View key={g.id} style={styles.group}>
              <Text variant="label" weight="semibold" color="text-strong">
                {g.label ?? t(`app.tpl.picker.${g.id}`)}
              </Text>
              {g.note ? (
                <Text variant="body-sm" color="text-muted">
                  {g.note}
                </Text>
              ) : null}
              <ChoiceRows
                label={g.label ?? t(`app.tpl.picker.${g.id}`)}
                tap="do"
                options={g.items.map((x) => ({ id: x.name, label: x.name, sub: x.example }))}
                onSelect={(name) => {
                  setOpen(false);
                  insert(name);
                }}
              />
            </View>
          ))}
      </Sheet>
    </>
  );
}

/**
 * The variables in one card, each with its own fallback (C-135): the name (the chip only when it
 * is empty or unknown, SEND-15), where its value comes from with an example, then "If it's empty"
 * and the quiet field with her word. Left blank, the field says the email waits instead.
 */
export function VariableFallbacks({ p }: { p: TemplateViewProps }) {
  const t = useT();
  return (
    <Card title={t('app.tpl.variables')}>
      {p.variables.map((v, i) => (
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
          <View style={styles.fallback}>
            <View style={styles.ifEmpty}>
              <Text variant="body-sm" color="text-muted">
                {t('app.tpl.var.ifEmpty')}
              </Text>
            </View>
            <View style={styles.grow}>
              <TextField
                label=""
                value={v.fallback ?? ''}
                onChange={(text) => p.onVariableFallback?.(v.name, text)}
                placeholder={t('app.tpl.var.none')}
                variant="quiet"
              />
            </View>
          </View>
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The quiet button keeps to the start, under her words. */
  add: { alignItems: 'flex-start' },
  group: { gap: theme.space['space-1'] },
  row: (first: boolean) => ({
    gap: theme.space['space-1'],
    paddingTop: first ? 0 : theme.space['space-3'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
  /** "If it's empty" at the start, her word beside it in the quiet field. */
  fallback: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  ifEmpty: { flexShrink: 0 },
  grow: { flex: 1, minWidth: 0 },
}));
