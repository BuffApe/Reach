import { useT } from '@buffcore/i18n/react';
import { Button, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface UnusableRow {
  /** "Row 17". */
  row: string;
  /** Why: "No email address". */
  reason: string;
}

export interface ImportReviewViewProps {
  source: 'spreadsheet' | 'stripe';
  /** Counts, formatted with `Intl` by the route. */
  rows: string;
  people: string;
  merged: string;
  unusable: readonly UnusableRow[];
  unusableCount: string;
  /** The tag everyone brought in gets ("beta user"). */
  tag?: string;
  /** How many said yes to email in the file; none when the file has no such column. */
  said?: string;
  /** How many the question is about: those who left it blank, or everyone with no such column. */
  blank: string;
  /** Nobody left it blank: there is nothing to ask. */
  noQuestion?: boolean;
  answer?: 'yes' | 'unsure';
  where: string;
  /** The import has run: show what happened instead of what will. */
  done?: boolean;
  /** After it ran: the counts that matter, formatted. */
  agreedAfter?: string;
  waitingAfter?: string;
  load?: Load;
  offline?: boolean;
  /** The step back; there is none once they are in. */
  onBack: () => void;
  /** Close the task, back to People. */
  onClose: () => void;
  onRetry?: () => void;
  onAnswer: (answer: 'yes' | 'unsure') => void;
  onWhere: (value: string) => void;
  onImport: () => void;
  onPeople: () => void;
  onMore: () => void;
}

/** What will happen, then what did (C-008, C-010): new people, merges, rows we can't use, consent. */
export function ImportReviewView(p: ImportReviewViewProps) {
  const t = useT();
  // Consent is never assumed: a blank is "they haven't answered" until she says otherwise.
  const answer = p.answer ?? 'unsure';
  const question = t(p.said ? 'app.review.questionBlank' : 'app.review.questionAll', {
    blank: p.blank,
  });
  const primary = p.done ? (
    <Button size="lg" onPress={p.onPeople}>
      {t('app.review.seePeople')}
    </Button>
  ) : (
    <Button size="lg" disabled={p.offline} onPress={p.onImport}>
      {t('app.review.import', { people: p.people })}
    </Button>
  );
  return (
    <PageFrame
      title={t(p.done ? 'app.review.barDone' : 'app.review.bar')}
      heading={t(p.done ? 'app.review.doneTitle' : 'app.review.title', { people: p.people })}
      intro={
        p.done
          ? t('app.review.doneBody')
          : p.said
            ? t('app.review.said', { said: p.said })
            : undefined
      }
      onBack={p.done ? undefined : p.onBack}
      onClose={p.onClose}
      dirty={!p.done && (Boolean(p.answer) || p.where.trim() !== '')}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={primary}
    >
      {p.done ? (
        <>
          <Card>
            <FactRows
              ends
              facts={[
                {
                  id: 'agreed',
                  label: t('app.review.agreedAfter'),
                  value: p.agreedAfter ?? '',
                  tabular: true,
                },
                {
                  id: 'waiting',
                  label: t('app.review.waitingAfter'),
                  value: p.waitingAfter ?? '',
                  help: t('app.review.waitingHelp'),
                  tabular: true,
                },
              ]}
            />
          </Card>
          <Text variant="body-sm" color="text-muted">
            {t('app.review.done.flows')}
          </Text>
          <Button variant="ghost" size="lg" onPress={p.onMore}>
            {t('app.review.more')}
          </Button>
        </>
      ) : (
        <>
          {p.noQuestion ? null : (
            <>
              <Card title={question}>
                <ChoiceRows
                  label={question}
                  options={[
                    { id: 'unsure', label: t('app.review.unsure') },
                    { id: 'yes', label: t('app.review.yes') },
                  ]}
                  selected={answer}
                  onSelect={(id) => p.onAnswer(id === 'yes' ? 'yes' : 'unsure')}
                />
              </Card>
              {/* One line on what the answer means: never a paragraph under the choice. */}
              <Text variant="body-sm" color="text-muted">
                {t(answer === 'yes' ? 'app.review.yesHelp' : 'app.review.unsureHelp')}
              </Text>
            </>
          )}
          <TextField
            label={t('app.review.where')}
            value={p.where}
            onChange={p.onWhere}
            help={t('app.review.whereHelp')}
          />
          <Details {...p} />
        </>
      )}
    </PageFrame>
  );
}

/**
 * The details, as counts in one card: the rows, the merges, the rows we can't use, the tag; and,
 * in the same card, each row we can't use with why.
 */
function Details(p: ImportReviewViewProps) {
  const t = useT();
  const stripe = p.source === 'stripe';
  return (
    <Card title={t('app.review.details')}>
      <FactRows
        ends
        facts={[
          { id: 'rows', label: t(`app.review.rows.${p.source}`), value: p.rows, tabular: true },
          {
            id: 'merged',
            label: t(stripe ? 'app.review.merged.stripe' : 'app.review.merged'),
            value: p.merged,
            help: t(stripe ? 'app.review.mergedHelp.stripe' : 'app.review.mergedHelp'),
            tabular: true,
          },
          {
            id: 'unusable',
            label: t('app.review.unusable'),
            value: p.unusableCount,
            help: t('app.review.unusableHelp'),
            tabular: true,
          },
          ...(p.tag ? [{ id: 'tag', label: t('app.review.tag'), value: p.tag }] : []),
        ]}
      />
      {p.unusable.length > 0 ? (
        <View style={styles.apart}>
          <Text variant="label" weight="semibold" color="text-strong">
            {t('app.review.unusableTitle')}
          </Text>
          <FactRows facts={p.unusable.map((u) => ({ id: u.row, label: u.row, value: u.reason }))} />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The rows it can't use, under a hairline: a list of their own, after the counts. */
  apart: {
    gap: theme.space['space-1'],
    paddingTop: theme.space['space-3'],
    borderTopWidth: theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  },
}));
