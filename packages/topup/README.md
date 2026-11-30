# topup

`packages/topup` is how Reach adds money to a balance. It knows nothing of any product: the package that
asks (Reach, for adding money to a balance) credits what was paid. It is written the way `channels` is: its
providers sit behind one contract (`Provider` in `src/provider.ts`: `start` and `result`).

It was the key `payments` (C-012) until C-094, which renamed it so BuffCore's own `@buffcore/payments`,
the extension that takes real money on Stripe's page, can sit beside it. The table moved with it
(`payments_checkout` is now `topup_checkout`, rows kept, in this package's one migration), and so did the
routes (`/v1/ext/topup/…`) and the keys other packages ask by (`topup.…`).

- **A checkout** is an amount in cents (US dollars) and what it is for, in the asking package's own
  key (`reach.topup`). It is open until it is paid or given up on (`failed`).
- **The simulator** is the only provider here, in development and tests (`APE_ENV` `development` or
  `test`). Nothing leaves the process and no host is called. Its "page to pay on" is the way back, so
  the return trip runs end to end, and a simulated payment is paid when it is asked about.
  `POST /v1/ext/topup/checkouts/:id/simulate` (`{ "outcome": "failed" }`) decides it first, the way
  the email simulator bounces `bounce@…`. A real provider's payment is never changed from there.
- **Off** everywhere else (staging, production) on its own: opening a checkout answers `unavailable`,
  with nothing charged. Real money, in Stripe's test mode until Reach takes it, is `@buffcore/payments`
  (C-094), which declares `api.stripe.com` and its place in its own grant.

## What it grants and asks

`reads: []`, `hosts: []`, no places: it holds no person data and calls no one.

## What other packages ask, by key

| Key | Does |
| --- | --- |
| `topup.create_checkout` | Opens a checkout for an amount, a reference and a way back (a path in the app, never another site). Answers `created` with the checkout and the address of the page to pay on, or `unavailable`. |
| `topup.check_checkout` | Asks the provider how it stands and keeps what it says. Safe to ask again; a settled one is not asked again. |

The way back is the app's own address (`APE_APP_URL`) with `?checkout=<id>` added (and `&canceled=1`
on a cancel link), so the screen that gets her back can ask how it went. There is no webhook: a
simulated payment is confirmed only when someone asks.

## Testing

`pnpm --filter topup-extension test` runs its own small product: the simulator end to end, the
choice of provider by environment, the refusal of a way back that leaves the app, the migration's
up → down → up round trip, and its adopting a database that still has the table as `payments_checkout`.
Reach's side of the same exchange is tested with the real package in
`packages/reach/src/topup-simulator.test.ts`.
