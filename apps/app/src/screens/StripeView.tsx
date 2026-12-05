import { useT } from '@buffcore/i18n/react';
import { Button, SettingRow, Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PAYMENTS_EVERY_MINUTES } from './payments-every.ts';
import { StripePayments, type StripePaymentsProps } from './StripePayments.tsx';

export type { StripePaymentsProps } from './StripePayments.tsx';

/**
 * Where her Stripe account stands (C-110): before she leaves for Stripe's own page, on her way, just
 * back with the customers found, declined, Stripe not answering, connected, or disconnected.
 */
export type StripeStatus =
  | 'connect'
  | 'opening'
  | 'declined'
  | 'failed'
  | 'found'
  | 'connected'
  | 'disconnected';

export interface StripeViewProps {
  /**
   * Where it stands. C-010's route still says only `connected`, against its practice reader, until
   * C-110 is built: then the page is "found" when connected and "connect" when not.
   */
  status?: StripeStatus;
  connected?: boolean;
  /** Her account's name at Stripe: once connected, and after, to say what was disconnected. */
  account?: string;
  /** How many customers it found, formatted with `Intl`: shown just back from Stripe. */
  customers: string;
  /** When Reach last read them, formatted with `Intl`: shown once connected. */
  readAt?: string;
  /** How many people came in from Stripe: they stay when she disconnects. */
  kept?: number;
  load?: Load;
  offline?: boolean;
  /** The step back, to choosing where from. */
  onBack: () => void;
  /** Close the task, back to People. */
  onClose: () => void;
  onRetry?: () => void;
  /** Opens Stripe's own page: "Connect Stripe", and "Try again". */
  onConnect: () => void;
  /** Just back: what will happen to each customer, before anyone is added. */
  onReview: () => void;
  /** Connected: reads the list now, then the same review. */
  onRead?: () => void;
  /** Connected: removes Reach's access at Stripe; her people stay. */
  onDisconnect?: () => void;
  /**
   * Payments start her flows (C-136): what Reach listens for and the last one read, once connected.
   * A connection that can't read them heads her account "Can't read payments", and Reconnect
   * Stripe takes Read again's place.
   */
  payments?: StripePaymentsProps;
}

/** Before she leaves for Stripe: what Reach reads, and what it never touches. */
function WhatItReads() {
  const t = useT();
  return (
    <>
      <Card title={t('app.stripe.reads')} icon="eye">
        <SettingRow
          first
          icon="users"
          label={t('app.stripe.readsWhat')}
          help={t('app.stripe.readsWhen')}
        />
        <SettingRow
          icon="refresh-cw"
          label={t('app.stripe.readsPayments')}
          help={t('app.stripe.readsPaymentsWhen', { n: PAYMENTS_EVERY_MINUTES })}
        />
      </Card>
      <Card title={t('app.stripe.never')} icon="lock">
        <SettingRow first icon="credit-card" label={t('app.stripe.neverMoney')} />
        <SettingRow icon="shield-check" label={t('app.stripe.neverChange')} />
      </Card>
      <Text variant="caption" color="text-muted">
        {t('app.stripe.free')}
      </Text>
    </>
  );
}

/** What went wrong, or that Stripe's page is opening: a line above the same page. */
function StatusBanner({ status }: { status: StripeStatus }) {
  const t = useT();
  if (status === 'opening')
    return (
      <StateLine
        tone="waiting"
        icon="loader-circle"
        title={t('app.stripe.opening.title')}
        body={t('app.stripe.opening.body')}
      />
    );
  if (status === 'declined')
    return (
      <StateLine
        tone="low"
        icon="circle-alert"
        title={t('app.stripe.declined.title')}
        body={t('app.stripe.declined.body')}
      />
    );
  if (status === 'failed')
    return (
      <StateLine
        tone="error"
        title={t('app.stripe.failed.title')}
        body={t('app.stripe.failed.body')}
      />
    );
  return null;
}

/** The bar's buttons: Review just back, Read again once connected, else Connect or Try again. */
function Actions({ s, p, refused }: { s: StripeStatus; p: StripeViewProps; refused: boolean }) {
  const t = useT();
  if (s === 'found') {
    return (
      <Button size="lg" disabled={p.offline} onPress={p.onReview}>
        {t('app.stripe.review')}
      </Button>
    );
  }
  // A connection that can't read payments (C-136): connecting again is the one next step.
  if (s === 'connected') {
    return (
      <Button size="lg" disabled={p.offline} onPress={refused ? p.payments?.onReconnect : p.onRead}>
        {t(refused ? 'app.stripe.pay.reconnect' : 'app.stripe.readAgain')}
      </Button>
    );
  }
  return (
    <Button
      size="lg"
      disabled={p.offline || s === 'opening'}
      loading={s === 'opening'}
      onPress={p.onConnect}
    >
      {t(s === 'declined' || s === 'failed' ? 'app.stripe.tryAgain' : 'app.stripe.connect')}
    </Button>
  );
}

/** Just back from Stripe: connected, and how many customers it found. */
function Found({ p }: { p: StripeViewProps }) {
  const t = useT();
  return (
    <>
      <StateLine
        tone="done"
        title={
          p.account
            ? t('app.stripe.connectedTo', { account: p.account })
            : t('app.stripe.connected')
        }
        body={t('app.stripe.foundBody')}
      />
      <SettingRow first label={t('app.stripe.customers')}>
        <Figure tone="strong">{p.customers}</Figure>
      </SettingRow>
    </>
  );
}

/**
 * Her account, connected: its head says where it stands ("Can't read payments" when Reach can't,
 * C-136), when it last read, then one line of how it reads: payments every 5 minutes by itself,
 * customers now when she taps Read again. Unreadable, the payments card says what to do.
 */
function Connected({
  p,
  account,
  refused,
}: {
  p: StripeViewProps;
  account: string;
  refused: boolean;
}) {
  const t = useT();
  return (
    <>
      <Card title={account} meta={t(refused ? 'app.stripe.pay.cantRead' : 'app.stripe.connected')}>
        {p.readAt ? (
          <Text variant="body-sm" color="text-muted">
            {t('app.stripe.lastRead', { when: p.readAt })}
          </Text>
        ) : null}
      </Card>
      {refused ? null : (
        <Text color="text-muted">
          {p.payments
            ? t('app.stripe.pay.cadence', { n: PAYMENTS_EVERY_MINUTES })
            : t('app.stripe.onlyWhen')}
        </Text>
      )}
    </>
  );
}

/** Bring in her Stripe customers (C-010, C-110): connect on Stripe's page, review, read again. */
export function StripeView(p: StripeViewProps) {
  const t = useT();
  const s: StripeStatus = p.status ?? (p.connected ? 'found' : 'connect');
  const account = p.account ?? t('app.stripe.bar');
  const before = s === 'connect' || s === 'opening' || s === 'declined' || s === 'failed';
  const refused = p.payments?.state === 'unreadable';
  const title =
    s === 'connected'
      ? t('app.stripe.connectedTitle')
      : s === 'disconnected'
        ? t('app.stripe.offTitle')
        : t('app.stripe.title');
  return (
    <PageFrame
      title={t('app.stripe.bar')}
      heading={title}
      onBack={p.onBack}
      onClose={p.onClose}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={<Actions s={s} p={p} refused={refused} />}
      secondary={
        s === 'connected' ? (
          <Button size="lg" variant="secondary" disabled={p.offline} onPress={p.onDisconnect}>
            {t('app.stripe.disconnect')}
          </Button>
        ) : undefined
      }
    >
      <StatusBanner status={s} />
      {before ? (
        <>
          <Text color="text-muted">{t('app.stripe.leave')}</Text>
          <WhatItReads />
        </>
      ) : null}
      {s === 'found' ? <Found p={p} /> : null}
      {s === 'connected' ? <Connected p={p} account={account} refused={refused} /> : null}
      {s === 'disconnected' ? (
        <>
          <Card title={account} meta={t('app.stripe.off')}>
            {null}
          </Card>
          <Text color="text-muted">{t('app.stripe.offBody')}</Text>
          <Text color="text-muted">{t('app.stripe.kept', { count: p.kept ?? 0 })}</Text>
        </>
      ) : null}
      {p.payments ? <StripePayments p={p.payments} /> : null}
    </PageFrame>
  );
}
