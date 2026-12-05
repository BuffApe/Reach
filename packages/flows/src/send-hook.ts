import { type Ctx, hookPoint } from '@buffcore/server';

/** What the send route asks: whose key it is, and, once the send is checked, who it goes to. */
export interface ProductSendAsk {
  key: string;
  to?: { email: string; name?: string | undefined };
}

/** Whose key it is (the workspace, the key, who made it) and, when asked, the person it goes to. */
export interface ProductSender {
  accountId: string;
  sourceId: string;
  createdBy: string | null;
  person?: { id: string; created: boolean };
}

/**
 * One email her product sends with its key (C-137): `contacts` holds the keys and the people, so it
 * answers this by name in its `contributes` (`{ to: 'flows.product_sender', answer }`), as `flows`
 * answers its events, and `flows` knows nothing of its tables. No answer (no `contacts`, a wrong or
 * stopped key) refuses the send.
 */
export const onProductSender = hookPoint<
  (ctx: Ctx, ask: ProductSendAsk) => Promise<ProductSender | undefined>
>('flows.product_sender', 'first');
