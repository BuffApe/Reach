import { useT } from '@buffcore/i18n/react';
import { AppFrame, Button, Page, Text, TopBar } from '@buffcore/ui';
import { ApprovalCard } from '../../../../design/components/ApprovalCard.tsx';
import { Card } from '../../../../design/components/Card.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { ColumnActionBar } from './ColumnActionBar.tsx';
import { NetBanner } from './NetBanner.tsx';

export interface FirstEmailViewProps {
  /** The welcome email, in her product's voice, footer included. */
  subject: string;
  draft: string;
  /** Her own address: the only place this goes. */
  to: string;
  /** Formatted with `Intl` by the route, or "Free" when it costs nothing; shown in mono. */
  cost: string;
  sentAt?: string;
  /** `sent`: it left, and nothing has said more. `delivered`: only when a provider reports it. */
  status: 'draft' | 'sending' | 'sent' | 'delivered' | 'failed';
  offline?: boolean;
  onSend: () => void;
  onChange: () => void;
  onDone: () => void;
}

/**
 * The first win (C-004, J1 step 4): the draft and its cost before sending, then "On its way" (C-107),
 * and "It arrived" only once a provider reports delivery. As on every step, the one action is at
 * the bottom; the sent email reads as a card, as mail does on a phone.
 */
export function FirstEmailView(p: FirstEmailViewProps) {
  const t = useT();
  const delivered = p.status === 'delivered';
  const sent = p.status === 'sent' || delivered;
  const failed = p.status === 'failed';
  const bar = sent ? (
    <ColumnActionBar
      primary={
        <Button size="lg" onPress={p.onDone}>
          {t('app.firstEmail.home')}
        </Button>
      }
      fullWidth
    />
  ) : (
    <ColumnActionBar
      secondary={
        <Button variant="secondary" size="lg" onPress={p.onChange}>
          {t('app.firstEmail.change')}
        </Button>
      }
      primary={
        <Button
          size="lg"
          loading={p.status === 'sending'}
          disabled={p.status === 'sending' || p.offline}
          onPress={p.onSend}
        >
          {t(failed ? 'app.firstEmail.retry' : 'app.firstEmail.send')}
        </Button>
      }
      fullWidth
    />
  );
  return (
    <AppFrame
      topBar={<TopBar width="narrow" title={t('app.name')} />}
      banner={<NetBanner offline={p.offline} />}
      actionBar={bar}
    >
      <Page width="narrow">
        {/* The step in muted words: the yellow path would be a second accent beside the primary. */}
        <Text variant="label" color="text-muted">
          {t('app.step.label', { n: sent ? 4 : 3, total: 4 })}
        </Text>
        {failed ? (
          <StateLine
            tone="error"
            title={t('app.firstEmail.failed.title')}
            body={t('app.firstEmail.failed.body')}
          />
        ) : null}
        {sent ? (
          <>
            <Text variant="heading-1">
              {t(delivered ? 'app.firstEmail.deliveredTitle' : 'app.firstEmail.sentTitle')}
            </Text>
            <Text color="text-muted">
              {delivered
                ? t('app.firstEmail.deliveredBody')
                : t('app.firstEmail.sentBody', { address: p.to })}
            </Text>
            <Card title={p.subject} meta={p.sentAt}>
              <Text color="text-body">{p.draft}</Text>
            </Card>
          </>
        ) : (
          <>
            <ApprovalCard
              title={t('app.firstEmail.title')}
              subject={p.subject}
              draft={p.draft}
              full
              people={t('app.firstEmail.people', { address: p.to })}
              time={t('app.firstEmail.now')}
              cost={p.cost}
            />
            <Text variant="body-sm" color="text-muted">
              {t('app.firstEmail.costNote')}
            </Text>
          </>
        )}
      </Page>
    </AppFrame>
  );
}
