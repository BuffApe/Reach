import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { Card } from '../../../../design/components/Card.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import type { SendAsProps, SendAsRecord } from './send-as.ts';

/**
 * What sending as her looks like (C-113, "What the person using it will ask"), in one caption line:
 * the person who gets it sees a normal email from her, and, for the owner, that letting him is
 * free. The record under the card shows the rest: every yes and every email sent with it.
 */
export function SendAsSeen({ p }: { p: SendAsProps }) {
  const t = useT();
  if (!p.mate) return null;
  const words = { owner: p.owner.first, mate: p.mate.first };
  // What letting someone costs is the owner's to know; the record under the card shows the rest.
  return (
    <Text variant="caption" color="text-muted">
      {t(p.viewer === 'owner' ? 'app.sendas.seen.owner' : 'app.sendas.seen.mate', words)}
    </Text>
  );
}

/** One line of the record, in words from where she is looking. */
function recordWords(t: ReturnType<typeof useT>, p: SendAsProps, r: SendAsRecord): string {
  const who = p.viewer === 'owner' ? 'owner' : 'mate';
  const words = { owner: p.owner.first, mate: p.mate?.first ?? '', to: r.to ?? '' };
  if (r.kind === 'granted') {
    return r.until
      ? t(`app.sendas.record.granted.${who}`, { ...words, until: r.until })
      : t(`app.sendas.record.grantedOpen.${who}`, words);
  }
  return t(`app.sendas.record.${r.kind}.${who}`, words);
}

/** The record: every yes, every email sent with it, every end and every try, newest first. */
export function SendAsRecordCard({ p }: { p: SendAsProps }) {
  const t = useT();
  if (p.record.length === 0) return null;
  return (
    <Card title={t('app.sendas.record')}>
      {p.record.map((r) => (
        <View key={r.id}>
          <Text variant="body-sm">{recordWords(t, p, r)}</Text>
          <Figure tone="muted" size="sm">
            {r.when}
          </Figure>
        </View>
      ))}
    </Card>
  );
}
