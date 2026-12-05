import { useT } from '@buffcore/i18n/react';
import { Card } from '../../../../design/components/Card.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';

/**
 * Payments start her flows (C-136): Reach reads her connected account's new payments every 5
 * minutes, through the read-only connection. Reading them, or a connection that can't read them
 * (she reconnects: the page's primary). Before she connects, "What Reach reads" says it once.
 */
export interface StripePaymentsProps {
  state: 'reading' | 'unreadable';
  /**
   * What Reach listens for, in plain words ("A payment"), each with the flows it starts, by name,
   * or that none does yet.
   */
  listens: readonly { id: string; label: string; starts: string }[];
  /** The last payment read: its plan, amount and who, formatted by the route, and when. */
  last?: { text: string; when: string };
  /** A connection that can't read payments: Stripe's own page, to connect it again. */
  onReconnect?: () => void;
}

/** What it listens for and the last one read, as facts: each row's label is what Stripe said. */
function Reading({ p }: { p: StripePaymentsProps }) {
  const t = useT();
  return (
    <FactRows
      facts={[
        ...(p.last
          ? [{ id: 'last', label: t('app.stripe.pay.last'), value: p.last.text, help: p.last.when }]
          : [{ id: 'last', label: t('app.stripe.pay.last'), value: t('app.stripe.pay.none') }]),
        ...p.listens.map((x) => ({ id: x.id, label: x.label, value: x.starts })),
      ]}
    />
  );
}

/**
 * "Payments start your flows", under her connected account: the last payment read and when, then
 * what Reach listens for and the flows each starts. How often Reach checks is said once, under her
 * account. Unreadable, it is one calm line instead; Reconnect Stripe is the page's primary.
 */
export function StripePayments({ p }: { p: StripePaymentsProps }) {
  const t = useT();
  return (
    <Card title={t('app.stripe.pay.title')}>
      {p.state === 'reading' ? <Reading p={p} /> : null}
      {p.state === 'unreadable' ? (
        <StateLine
          tone="error"
          title={t('app.stripe.pay.unreadable.title')}
          body={t('app.stripe.pay.unreadable.body')}
        />
      ) : null}
    </Card>
  );
}
