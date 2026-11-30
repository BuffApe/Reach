import { useT } from '@buffcore/i18n/react';
import { Button, Icon, type Option, Sheet, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { ColumnRows } from './ImportColumns.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface ColumnRow {
  header: string;
  /** An example from that column. */
  sample: string;
  /** What we think it is ("Email"), or "Not used". */
  fieldLabel: string;
  /** We matched it to something. */
  matched: boolean;
  /** Its meaning's id, to preselect in the sheet. */
  field: string;
}

export interface ImportFileViewProps {
  /** The file she picked; none yet means the picker shows. */
  file?: string;
  rows?: string;
  columns: readonly ColumnRow[];
  /** What a column can mean. */
  fields: readonly Option[];
  /** The column whose meaning she is choosing, if any. */
  editing?: string;
  /** We can't tell which column has email addresses. */
  emailMissing?: boolean;
  load?: Load;
  offline?: boolean;
  /** The step back, to choosing where from. */
  onBack: () => void;
  /** Close the task, back to People. */
  onClose: () => void;
  onRetry?: () => void;
  onPick: () => void;
  onEdit: (header: string) => void;
  onCloseEdit: () => void;
  onMatch: (header: string, field: string) => void;
  onReview: () => void;
}

/** Pick a file and match its columns (C-008): we guess, she fixes one. */
export function ImportFileView(p: ImportFileViewProps) {
  const t = useT();
  const editing = p.columns.find((c) => c.header === p.editing);
  return (
    <PageFrame
      title={t('app.file.bar')}
      heading={t(p.file ? 'app.file.matchTitle' : 'app.file.title')}
      onBack={p.onBack}
      onClose={p.onClose}
      dirty={Boolean(p.file)}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        p.file ? (
          <Button size="lg" disabled={p.offline || p.emailMissing} onPress={p.onReview}>
            {t('app.file.review')}
          </Button>
        ) : (
          // No file yet: choosing one is the screen's one action, at the bottom.
          <Button size="lg" icon="file-text" disabled={p.offline} onPress={p.onPick}>
            {t('app.file.pick')}
          </Button>
        )
      }
    >
      {p.file ? (
        <>
          <View style={styles.picked}>
            <Icon name="file-text" size="sm" color="text-muted" />
            <Text variant="body-sm" color="text-muted" numberOfLines={1}>
              {p.rows
                ? t('app.file.pickedLine', { file: p.file, rows: p.rows })
                : t('app.file.picked', { file: p.file })}
            </Text>
          </View>
          {p.emailMissing ? (
            <StateLine
              tone="low"
              title={t('app.file.noEmail.title')}
              body={t('app.file.noEmail.body')}
            />
          ) : (
            <Text color="text-muted">{t('app.file.matchBody')}</Text>
          )}
          <Card flush>
            <ColumnRows columns={p.columns} onEdit={p.onEdit} />
          </Card>
          <Sheet
            open={Boolean(editing)}
            title={t('app.file.sheetTitle')}
            onClose={p.onCloseEdit}
            closeLabel={t('app.file.close')}
          >
            <ChoiceRows
              label={t('app.file.sheetTitle')}
              options={p.fields}
              selected={editing?.field}
              onSelect={(field) => editing && p.onMatch(editing.header, field)}
            />
          </Sheet>
        </>
      ) : (
        <Text color="text-muted">{t('app.file.body')}</Text>
      )}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The file she picked, and how many rows it has, as one quiet line. */
  picked: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
}));
