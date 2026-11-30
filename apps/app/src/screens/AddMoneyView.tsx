import { useT } from '@buffcore/i18n/react';
import { Button, Icon, type Option, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceChips } from '../../../../design/components/ChoiceRows.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

/** Choosing an amount, at the provider's own sheet, it failed, or it went through. */
export type AddStatus = 'choose' | 'paying' | 'failed' | 'done';

export interface AddMoneyViewProps {
  status: AddStatus;
  /** The amounts she can add, formatted with `Intl` by the route; the smallest is the minimum. */
  amounts: readonly Option[];
  /** The chosen amount's id; Pay names that amount, as its chip says it. */
  selected?: string;
  /** The smallest amount she can add, formatted ("$10.00"). */
  minimum: string;
  /** After it went through: what was added and what she has now. */
  added?: string;
  balance?: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onSelect: (id: string) => void;
  /** Opens the provider's own payment sheet: we never draw a card form. */
  onPay: () => void;
  /** Back to the balance, once it went through. */
  onDone: () => void;
}

/** It went through: what she has now is the answer, with what was added said once above it. */
function Done({ added, balance }: { added?: string; balance?: string }) {
  const t = useT();
  return (
    <Card>
      <View style={styles.done}>
        <View style={[styles.line, styles.middle]}>
          <Icon name="circle-check" size="sm" color="success-ink" />
          <Text variant="caption" color="text-muted">
            {t('app.add.doneTitle', { amount: added ?? '' })}
          </Text>
        </View>
        <Figure tone="strong" size="lg">
          {balance ?? ''}
        </Figure>
      </View>
      <Text variant="body-sm" color="text-muted">
        {t('app.add.doneBody')}
      </Text>
    </Card>
  );
}

/**
 * Add money (C-012, HOME-09): a task. The amounts are chips, with where she pays (Stripe's own page)
 * under them; Pay names the amount chosen, in the bar's whole width on a phone and in the sheet's
 * foot on a computer. Then it is on its way, it failed (nothing charged), or it went through.
 */
export function AddMoneyView(p: AddMoneyViewProps) {
  const t = useT();
  const done = p.status === 'done';
  // The real chosen amount, from the chip she tapped: Pay never names a stale one.
  const chosen = p.amounts.find((a) => a.id === p.selected)?.label;
  const primary = done ? (
    <Button size="lg" onPress={p.onDone}>
      {t('app.add.done')}
    </Button>
  ) : (
    <Button
      size="lg"
      loading={p.status === 'paying'}
      disabled={p.offline || !chosen}
      onPress={p.onPay}
    >
      {!chosen
        ? t('app.add.choose')
        : t(p.status === 'failed' ? 'app.add.retry' : 'app.add.pay', { amount: chosen })}
    </Button>
  );
  // A task (HOME-09): Close at the start and no tab bar on a phone, a 640 px sheet on a computer
  // with Pay in its foot. The bar names it, so the page starts with what to do.
  return (
    <PageFrame
      title={t('app.add.title')}
      intro={done ? undefined : t('app.add.body', { minimum: p.minimum })}
      onClose={done ? p.onDone : p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={primary}
    >
      {done ? (
        <Done added={p.added} balance={p.balance} />
      ) : (
        <>
          {p.status === 'failed' ? (
            <StateLine
              tone="error"
              title={t('app.add.failed.title')}
              body={t('app.add.failed.body')}
            />
          ) : null}
          {p.status === 'paying' ? (
            <StateLine
              tone="waiting"
              icon="loader-circle"
              title={t('app.add.paying.title')}
              body={t('app.add.paying.body')}
            />
          ) : null}
          {/* FilterBar's chips on the canvas, as content choices are: choosing one never reflows them. */}
          <ChoiceChips
            label={t('app.add.amount')}
            options={p.amounts}
            selected={p.selected}
            size="md"
            onSelect={p.onSelect}
          />
          <View style={styles.line}>
            <View style={styles.glyph}>
              <Icon name="lock" size="sm" color="text-muted" />
            </View>
            <View style={styles.grow}>
              <Text variant="body-sm" color="text-muted">
                {t('app.add.note')}
              </Text>
            </View>
          </View>
        </>
      )}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The amount added, then the balance it made, as one block. */
  done: { gap: theme.space['space-1'] },
  /** A quiet glyph on the first line of its words. */
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-2'] },
  middle: { alignItems: 'center' },
  /** As tall as the words' first line, so the glyph sits on it. */
  glyph: { height: theme.lineHeight['line-height-body-sm'], justifyContent: 'center' },
  grow: { flex: 1, minWidth: 0 },
}));
