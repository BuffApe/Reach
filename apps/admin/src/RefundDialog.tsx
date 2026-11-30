import { Button, ConfirmDialog, Sheet, TextField } from '@buffcore/admin-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { DoneLine } from './DoneLine.tsx';
import { centsOf, giveOf, type Refused, refundable, type TopupRow, typedOf } from './money.ts';
import { ReasonField } from './ReasonField.tsx';
import { useWhen } from './when.ts';

export interface RefundDialogProps {
  topup: TopupRow;
  /** The amount typed, in dollars; it opens on the most that can go back. */
  amount: string;
  reason: string;
  /** The zone the page's times are in, and the time now: the payment is named by when it was paid. */
  timeZone: string;
  now: string;
  /** Why Stripe refused the last press; nothing changed, or Reach can't tell yet. */
  refused?: Refused;
  /** Refund was pressed before a reason was given (CONSOLE-03). */
  tried?: boolean;
  busy?: boolean;
  onAmount: (typed: string) => void;
  onReason: (reason: string) => void;
  /** Give back this many cents, for this reason: one refund per press, and a retry is that press. */
  onOk: (cents: number, reason: string) => void;
  /** Refund with no reason: the sheet asks for one, since a refund can't be undone. */
  onMissing: () => void;
  onCancel: () => void;
}

type T = ReturnType<typeof useT>;

/** Nothing changed, or Reach can't tell yet: what is true now, why, and one way on. */
function RefusedSheet(
  p: RefundDialogProps & { refused: Refused; t: T; money: (c: number) => string; paid: string },
) {
  const { t, money, topup } = p;
  const who = { workspace: topup.workspace, owner: topup.owner };
  // Stripe didn't answer: the press may have gone, so the sheet never says nothing went back.
  const unsure = p.refused === 'unavailable';
  // Trying again sends that same press, never more, and only while it can still go back.
  const again = unsure ? giveOf(p.amount, refundable(topup)) : null;
  // What the press asked for, which Reach can't tell went back or not.
  const asked = centsOf(p.amount) ?? topup.amountCents - topup.refundedCents;
  // When Stripe's own refund reaches Reach, the balance falls by it, and never below zero.
  const after = Math.max(0, topup.balanceCents - (topup.amountCents - topup.refundedCents));
  const close = (
    <Button variant={again ? 'ghost' : 'primary'} onClick={p.onCancel}>
      {t('admin.reach.money.refused.close')}
    </Button>
  );
  return (
    <Sheet
      title={t(
        unsure ? 'admin.reach.money.refused.unsure.title' : 'admin.reach.money.refused.title',
      )}
      onClose={p.onCancel}
      footer={
        <div style={{ display: 'flex', gap: 'var(--space-3)', justifyContent: 'flex-end' }}>
          {close}
          {again ? (
            <Button variant="danger" loading={p.busy} onClick={() => p.onOk(again, p.reason)}>
              {t('admin.reach.money.refused.again', { amount: money(again) })}
            </Button>
          ) : null}
        </div>
      }
    >
      <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
        <p style={{ margin: 0 }}>
          {t(
            !unsure
              ? 'admin.reach.money.refused.nothing'
              : asked === topup.amountCents
                ? 'admin.reach.money.refused.unsureAll'
                : 'admin.reach.money.refused.unsure',
            {
              ...who,
              amount: money(asked),
              paid: p.paid,
              balance: money(topup.balanceCents),
            },
          )}
        </p>
        <p style={{ margin: 0, color: 'var(--text-muted)' }}>
          {t(
            unsure && again === null
              ? 'admin.reach.money.refused.wait'
              : `admin.reach.money.refused.${p.refused}`,
            { ...who, after: money(after) },
          )}
        </p>
      </div>
    </Sheet>
  );
}

/**
 * Give money back (C-129): all of a paid top-up or part of it, never more than is left of the
 * workspace's balance, so it never goes below zero. It names the payment, says how much goes back
 * and to whose card, that Stripe emails them, what the balance becomes, what Stripe's fee costs
 * Reach and that it can't be undone; the audit keeps who, when and why. When Stripe refuses, it
 * says what is true now and what to do, and offers the same refund again only when that can work.
 */
export function RefundDialog(p: RefundDialogProps) {
  const t = useT();
  const { locale } = useLocale();
  const when = useWhen(p.timeZone, p.now);
  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  const { topup } = p;
  // Which payment: a workspace can pay the same amount twice in a day.
  const paid = t('admin.reach.money.payment', {
    amount: money(topup.amountCents),
    when: when(topup.at),
  });
  if (p.refused) return <RefusedSheet {...p} refused={p.refused} t={t} money={money} paid={paid} />;
  const who = { workspace: topup.workspace, owner: topup.owner };
  const max = refundable(topup);
  const give = giveOf(p.amount, max);
  const typed = centsOf(p.amount);
  const tooMuch = typed !== null && typed > max;
  const cents = give ?? 0;
  const after = topup.balanceCents - cents;
  const changes =
    give !== null
      ? [
          t(
            cents === topup.amountCents
              ? 'admin.reach.money.refund.back'
              : 'admin.reach.money.refund.backPart',
            {
              ...who,
              amount: money(cents),
              paid,
            },
          ),
          t('admin.reach.money.refund.balance', {
            ...who,
            from: money(topup.balanceCents),
            to: money(after),
          }),
          ...(after === 0 ? [t('admin.reach.money.refund.stops', who)] : []),
          t('admin.reach.money.refund.fee', { fee: money(topup.feeCents) }),
        ]
      : tooMuch
        ? // The field says the limit; this names the payment and whose card, once.
          [t('admin.reach.money.refund.from', { ...who, paid })]
        : [t('admin.reach.money.refund.unread', { example: typedOf(max) })];
  const reason = p.reason.trim();
  return (
    <ConfirmDialog
      title={t('admin.reach.money.refund.title', who)}
      changes={changes}
      undo={t('admin.reach.money.refund.undo')}
      recorded
      // Too much, or nothing read: OK corrects the amount to the most that can go back, and sends nothing
      // (CONSOLE-02). The amount on a red button is only ever one that can go back.
      danger={give !== null}
      busy={p.busy}
      ok={
        give !== null
          ? t('admin.reach.money.refund.ok', { amount: money(cents) })
          : t('admin.reach.money.refund.useMost', { amount: money(max) })
      }
      onOk={() =>
        give === null ? p.onAmount(typedOf(max)) : reason ? p.onOk(cents, reason) : p.onMissing()
      }
      onCancel={p.onCancel}
    >
      <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
        <TextField
          label={t('admin.reach.money.refund.amount')}
          value={p.amount}
          onChange={p.onAmount}
          inputMode="decimal"
          help={t(
            max < topup.amountCents - topup.refundedCents
              ? 'admin.reach.money.refund.upToLeft'
              : 'admin.reach.money.refund.upToPaid',
            { amount: money(max) },
          )}
          error={
            tooMuch
              ? t('admin.reach.money.refund.tooMuch', { ...who, left: money(max) })
              : undefined
          }
        />
        <ReasonField
          value={p.reason}
          onChange={p.onReason}
          placeholder={t('admin.reach.money.refund.whyHint')}
          tried={p.tried}
        />
      </div>
    </ConfirmDialog>
  );
}

/** What a refund did, once it worked: how much went back, to whose card, and the balance now. */
export interface RefundDone {
  cents: number;
  /** The top-up after the refund. */
  topup: TopupRow;
}

/** The notice after a refund worked, over the list it changed: a quiet line, not a box. */
export function RefundDoneLine({ done, onDismiss }: { done: RefundDone; onDismiss?: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  return (
    <DoneLine {...(onDismiss ? { onDismiss } : {})}>
      {t('admin.reach.money.done', {
        amount: money(done.cents),
        owner: done.topup.owner,
        workspace: done.topup.workspace,
        balance: money(done.topup.balanceCents),
      })}
    </DoneLine>
  );
}
