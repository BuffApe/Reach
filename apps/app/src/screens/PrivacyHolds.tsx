import { useT } from '@buffcore/i18n/react';
import { Icon, type IconName, Sheet, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { BACKUP_DAYS } from './privacy-data.ts';
import { type Holds, type Proof, useDay, useHoldRows } from './privacy-types.ts';
import { useSize } from './size.tsx';

/**
 * What Reach holds about one person, part by part, as fact rows between hairlines (short labels:
 * "Record", "AI remembers"). Extra rows (a proof's copies) follow the parts.
 */
export function HoldList(p: { holds: Holds; more?: readonly { label: string; value: string }[] }) {
  const rows = useHoldRows();
  const desk = useSize() !== 'phone';
  const facts = [...rows(p.holds), ...(p.more ?? [])].map((x) => ({
    id: x.label,
    label: x.label,
    value: x.value,
    tabular: true,
  }));
  return <FactRows facts={facts} desk={desk} />;
}

/** One quiet line with its glyph. */
function Line({ icon, children }: { icon: IconName; children: string }) {
  return (
    <View style={styles.line}>
      <Icon name={icon} size="sm" color="text-muted" />
      <View style={styles.grow}>
        <Text variant="body-sm" color="text-muted">
          {children}
        </Text>
      </View>
    </View>
  );
}

/**
 * A forget's proof, as a receipt of what it can prove: who on the team asked and when, the day it
 * ran and what Reach erased then, part by part, the copies still ready that it ended, the one code
 * kept, and what was out of its reach (copies downloaded before, backups for up to 30 more days,
 * records Reach keeps with no name). It names nobody: their name went with the rest. It says no
 * day the backups end: that is a day it can't prove.
 */
export function ProofSheet(p: {
  proof?: Proof;
  timeZone?: string;
  now?: string;
  onClose: () => void;
}) {
  const t = useT();
  const day = useDay(p.timeZone, p.now);
  const proof = p.proof;
  return (
    <Sheet
      open={Boolean(proof)}
      title={t('app.privacy.proof.title')}
      onClose={p.onClose}
      closeLabel={t('app.close')}
    >
      {proof ? (
        <View style={styles.sheet}>
          <Text color="text-body">
            {t('app.privacy.proof.body', {
              who: proof.by.first,
              asked: day(proof.asked),
              done: day(proof.done),
            })}
          </Text>
          <HoldList
            holds={proof.holds}
            more={
              proof.copies > 0
                ? [
                    {
                      label: t('app.privacy.proof.copies'),
                      value: t('app.privacy.proof.copies.value', { n: proof.copies }),
                    },
                  ]
                : []
            }
          />
          <Line icon="lock">{t('app.privacy.proof.kept')}</Line>
          <Line icon="circle-alert">
            {t('app.privacy.proof.limits', {
              done: day(proof.done),
              days: BACKUP_DAYS,
            })}
          </Line>
        </View>
      ) : null}
    </Sheet>
  );
}

const styles = StyleSheet.create((theme) => ({
  grow: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  sheet: { gap: theme.space['space-4'] },
}));
