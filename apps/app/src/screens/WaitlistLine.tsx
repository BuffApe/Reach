import { useT } from '@buffcore/i18n/react';
import { Icon, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { Head } from './PlaybookFold.tsx';

/** Someone at the top of the line: their place, the email they gave, how many friends confirmed. */
export interface WaitlistTop {
  id: string;
  place: string;
  email: string;
  friends: string;
}

/** A week on: the line's numbers, the milestone, and the top of it. */
export interface WaitlistLineProps {
  confirmed: string;
  rows: readonly string[];
  milestone?: string;
  top: readonly WaitlistTop[];
}

/**
 * A face's name from the address someone gave, as the page asks for nothing else:
 * "nadia.rahman@…" is Nadia Rahman, so the face says NR.
 */
export const nameOfEmail = (email: string) =>
  (email.split('@')[0] ?? email)
    .split(/[._+-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toLocaleUpperCase() + w.slice(1))
    .join(' ');

/**
 * The line a week on (C-035): how many confirmed as the answer, who never did and who went to the
 * end held under it as caption lines, the milestone, then the top of the line as people rows
 * (32 px faces with two letters, hairlines between, as "Next to go" draws them).
 */
export function WaitlistLine({ l, desk }: { l: WaitlistLineProps; desk: boolean }) {
  const t = useT();
  const rows = l.top.map((r, i) => (
    <View key={r.id} style={styles.row(i === 0, desk)}>
      <View style={styles.place}>
        <Figure tone="muted">{r.place}</Figure>
      </View>
      <Face name={nameOfEmail(r.email)} size={32} />
      <View style={styles.grow}>
        <Text variant="label" weight="semibold" color="text-strong" numberOfLines={1}>
          {r.email}
        </Text>
        <Text variant="caption" color="text-muted" tabular>
          {r.friends}
        </Text>
      </View>
    </View>
  ));
  return (
    <>
      <Head desk={desk}>{t('app.waitlist.line.title')}</Head>
      <View style={styles.figure}>
        <Figure size="lg" tone="strong">
          {l.confirmed}
        </Figure>
        {l.rows.map((row) => (
          <Text key={row} variant="caption" color="text-muted" tabular>
            {row}
          </Text>
        ))}
      </View>
      {l.milestone ? (
        <View style={styles.line}>
          <Icon name="flag" size="md" color="text-muted" />
          <View style={styles.grow}>
            <Text variant="body-sm" color="text-body">
              {l.milestone}
            </Text>
          </View>
        </View>
      ) : null}
      {desk ? (
        <View>
          <Head desk>{t('app.waitlist.line.top')}</Head>
          {rows}
        </View>
      ) : (
        <Card title={t('app.waitlist.line.top')} flush>
          {rows}
        </Card>
      )}
    </>
  );
}

/** A row's least height: a 32 px face and two lines, with room to tap. */
const ROW = 56;

const styles = StyleSheet.create((theme) => ({
  figure: { gap: theme.space['space-1'] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  /** The place's column, wide enough for "#1,000", so the faces line up. */
  place: { minWidth: theme.space['space-10'] },
  row: (first: boolean, desk: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-3'],
    minHeight: ROW,
    paddingVertical: theme.space['space-2'],
    paddingHorizontal: desk ? 0 : theme.space['space-4'],
    borderTopWidth: first ? 0 : theme.border['border-width-hairline'],
    borderTopColor: theme.color['border-hairline'],
  }),
}));
