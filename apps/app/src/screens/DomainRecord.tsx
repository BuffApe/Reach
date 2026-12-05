import { useLocale, useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { Icon, type IconName, Text } from '@buffcore/ui';
import { Fragment } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { reachRadius } from '../../../../design/reach-tokens.ts';
import { type Copy, RecordLines, type RecordText } from './RecordLines.tsx';

/** Where one record stands: not checked yet, being checked, found, not seen yet, or not as written. */
export type RecordStatus = 'new' | 'checking' | 'found' | 'waiting' | 'wrong';

/**
 * Each checked status as a glyph and an ink, with its word beside it: never a tinted box. Before
 * the first check a record says nothing (START-14): "Not checked" on every row was only noise.
 */
const LOOK: Record<Exclude<RecordStatus, 'new'>, { icon: IconName; ink: ColorToken }> = {
  checking: { icon: 'loader-circle', ink: 'text-muted' },
  found: { icon: 'check', ink: 'success-ink' },
  waiting: { icon: 'clock', ink: 'text-muted' },
  wrong: { icon: 'triangle-alert', ink: 'attention-ink' },
};

export interface DomainRecordProps extends RecordText {
  /** Its place in the list, from 1. */
  n: number;
  /** What it does, in plain words ("Shows it's your domain"). */
  purpose: string;
  status: RecordStatus;
  /** More records that do the same thing (signing's three), in the same well, each with Copy. */
  also?: readonly RecordText[];
  /**
   * A caption right under the well, when a step of several shows only the one to paste again:
   * how many of its records were found ("2 of 3 found"), formatted by the caller (C-139).
   */
  progress?: string;
  /** A line under the well: what to type when her provider adds the domain itself. */
  tip?: string;
  /** The name or value just copied: its button shows a check. */
  copied?: string;
  onCopy?: Copy;
}

/** Something done, as the one state line (polish PC-03): a green glyph, a sentence, a quiet line. */
export function ReadyNote(p: { title: string; body?: string; oneLine?: boolean }) {
  return <StateLine tone="done" title={p.title} body={p.body} oneLine={p.oneLine} />;
}

/**
 * One step to add, as a numbered line with where it stands at the end once it was checked. Until
 * it is found, one sunken well under it holds its records (signing's three together), each with
 * its type, name and value and a copy button. A found step folds to its line.
 */
export function DomainRecord(p: DomainRecordProps) {
  const t = useT();
  const { locale } = useLocale();
  const look = p.status === 'new' ? undefined : LOOK[p.status];
  const records: RecordText[] = [p, ...(p.also ?? [])];
  // Each copy button names its own record: in a step of three, which of the three it is.
  const labels = (part: number) =>
    records.length > 1
      ? {
          nameLabel: t('app.domain.copyNamePart', { n: p.n, part }),
          valueLabel: t('app.domain.copyValuePart', { n: p.n, part }),
        }
      : {
          nameLabel: t('app.domain.copyName', { n: p.n }),
          valueLabel: t('app.domain.copyValue', { n: p.n }),
        };
  return (
    <View style={styles.step}>
      <View style={styles.top}>
        <View style={styles.lineBox}>
          <View style={styles.number}>
            <Text variant="caption" weight="bold" color="text-muted">
              {new Intl.NumberFormat(locale).format(p.n)}
            </Text>
          </View>
        </View>
        <View style={styles.grow}>
          <Text weight="semibold" color="text-strong">
            {p.purpose}
          </Text>
        </View>
        {look ? (
          <View style={[styles.lineBox, styles.status]}>
            <Icon name={look.icon} size="sm" color={look.ink} />
            <Text variant="caption" weight="medium" color={look.ink}>
              {t(`app.domain.state.${p.status}`)}
            </Text>
          </View>
        ) : null}
      </View>
      {p.status === 'found' ? null : (
        <View style={styles.under}>
          <View style={styles.well}>
            {records.map((r, i) => (
              <Fragment key={`${r.name} ${r.value ?? ''}`}>
                {i > 0 ? <View style={styles.rule} /> : null}
                <RecordLines {...r} {...labels(i + 1)} copied={p.copied} onCopy={p.onCopy} />
              </Fragment>
            ))}
          </View>
          {p.progress ? (
            <Text variant="caption" color="text-muted">
              {p.progress}
            </Text>
          ) : null}
          {p.tip ? (
            <Text variant="body-sm" color="text-muted">
              {p.tip}
            </Text>
          ) : null}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  step: { gap: theme.space['space-2'] },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  /** As tall as the purpose's first line, so the number and the status sit on it. */
  lineBox: { height: theme.lineHeight['line-height-body'], justifyContent: 'center' },
  number: {
    width: theme.size['icon-md'],
    height: theme.size['icon-md'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: theme.color['surface-sunken'],
  },
  status: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  grow: { flex: 1, minWidth: 0 },
  /** The well and the tip start under the purpose, past the number. */
  under: {
    gap: theme.space['space-2'],
    marginStart: theme.size['icon-md'] + theme.space['space-2'],
  },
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
  /** Between the records of one step: a hairline, as between rows. */
  rule: {
    height: theme.border['border-width-hairline'],
    backgroundColor: theme.color['border-hairline'],
  },
}));
