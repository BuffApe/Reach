/**
 * When Reach reads her Stripe payments (C-136): on every 5-minute mark (`contacts.read_payments`,
 * `*\/5 * * * *`). The simulator's payment happens at the first read of a new connection, so a journey
 * that connects and then turns a flow on starts clear of a read: the flow is on before the payment.
 */
export const READ_EVERY_MS = 5 * 60_000;

/** Time to connect Stripe and turn a flow on, with room to spare. */
export const CONNECT_AND_TURN_ON_MS = 60_000;

/** How long to wait at `now` so the next read comes after connecting and turning on: 0 when it already does. */
export function waitClearOfRead(now: number): number {
  const left = READ_EVERY_MS - (now % READ_EVERY_MS);
  return left < CONNECT_AND_TURN_ON_MS ? left + 5_000 : 0;
}
