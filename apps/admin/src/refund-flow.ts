import { useAdmin } from '@buffcore/admin-shell';
import { refundTopup } from 'reach-extension/contract';
import { useState } from 'react';
import type { z } from 'zod';
import { type Refused, refundable, type TopupRow, typedOf } from './money.ts';
import type { RefundDialogProps, RefundDone } from './RefundDialog.tsx';

/** The refund sheet as it is open: which top-up, what is typed, the press's key, and what Stripe said. */
interface Open {
  topupId: string;
  amount: string;
  reason: string;
  /** This press's own key: a retry, after Stripe didn't answer, sends the same one. */
  key: string;
  refused?: Refused;
  /** Refund was pressed before a reason was given (CONSOLE-03). */
  tried?: boolean;
  busy: boolean;
}

type Answer = z.infer<typeof refundTopup.response>;

/**
 * The refund flow on a list of top-ups (C-129), shared by `/money` and a workspace's Money tab: a
 * Refund opens the sheet on the most that can go back; a row waiting on Stripe opens its own press
 * again, with its key and its amount; the press asks the route, and the answer is what the sheet and
 * the list say. `reload` reads the list again after every answer, so what is shown is what the route
 * holds. A call that fails is "Stripe didn't answer": Reach can't tell whether it went, and the press
 * is the one to send again.
 */
export function useRefundFlow(
  rows: readonly TopupRow[],
  reload: () => Promise<readonly TopupRow[]>,
) {
  const { api } = useAdmin();
  const [open, setOpen] = useState<Open | null>(null);
  const [done, setDone] = useState<RefundDone | undefined>();
  const topup = open ? rows.find((row) => row.id === open.topupId) : undefined;

  const onRefund = (topupId: string) => {
    // The list offers a refund only on a row it holds.
    const row = rows.find((one) => one.id === topupId) as TopupRow;
    setDone(undefined);
    // Waiting on Stripe: that same press again, never a new one.
    const press = row.waiting;
    setOpen(
      press?.key
        ? {
            topupId,
            amount: typedOf(press.cents),
            reason: '',
            key: press.key,
            refused: 'unavailable',
            busy: false,
          }
        : {
            topupId,
            amount: typedOf(refundable(row)),
            reason: '',
            key: crypto.randomUUID(),
            busy: false,
          },
    );
  };

  const press = async (open: Open, cents: number, reason: string) => {
    setOpen({ ...open, busy: true });
    let answer: Answer | null = null;
    try {
      answer = await api.call(refundTopup, {
        params: { topupId: open.topupId },
        body: { key: open.key, cents, reason },
      });
    } catch {
      // It may have gone or not: the sheet says so, and keeps the press.
    }
    const fresh = await reload();
    if (answer?.status === 'refunded') {
      setOpen(null);
      // The top-up as it stands now: given back, and the balance after it.
      setDone({
        cents: answer.refundedCents,
        topup: fresh.find((row) => row.id === open.topupId) as TopupRow,
      });
      return;
    }
    if (answer?.status === 'too-much') {
      // More than can go back now (another refund holds some): the sheet opens on the most that can.
      setOpen({ ...open, amount: typedOf(answer.mostCents), reason, busy: false });
      return;
    }
    const refused: Refused = answer?.status === 'refused' ? answer.why : 'unavailable';
    setOpen({ ...open, amount: typedOf(cents), reason, refused, busy: false });
  };

  const refund: Omit<RefundDialogProps, 'timeZone' | 'now'> | undefined =
    open && topup
      ? {
          topup,
          amount: open.amount,
          reason: open.reason,
          ...(open.refused ? { refused: open.refused } : {}),
          ...(open.tried ? { tried: true } : {}),
          busy: open.busy,
          onAmount: (amount) => setOpen({ ...open, amount }),
          onReason: (reason) => setOpen({ ...open, reason }),
          onOk: (cents, reason) => void press(open, cents, reason),
          onMissing: () => setOpen({ ...open, tried: true }),
          onCancel: () => {
            setOpen(null);
            void reload();
          },
        }
      : undefined;

  return { refund, done, onRefund, onDone: () => setDone(undefined) };
}
