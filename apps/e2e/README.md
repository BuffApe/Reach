# Reach end-to-end journeys

Install the workspace dependencies and the same Chromium headless shell that prototype snapshots use.

```sh
pnpm install
pnpm --dir apps/e2e exec playwright install chromium-headless-shell
```

Start `pnpm dev` and run `pnpm test:e2e` from the same worktree. Set `APE_AI_MODE=fixture` in both processes. Export any custom `APE_API_URL`, `APE_ADMIN_URL`, and `APE_APP_URL` in the test shell as well. Defaults are HTTP at `127.0.0.1` on ports 4700, 4701, and 4702 respectively.

The runner resets the development database with `pnpm ape seed --reset`, then loads the desk sample on that account with `pnpm ape seed desk`. Use a disposable local development database and leave the live email service off. Sign-up's bot check runs on Cloudflare's test keys in development: the browser gets a stand-in for the Turnstile widget, and the API still checks its token with Cloudflare, so the API needs to reach `challenges.cloudflare.com`. The API and worker write development mail under `.ape/emails` in the worktree. The unsubscribe journey needs an HTTPS loopback app origin with a certificate trusted by Node and Chromium, configured for both the dev processes and the runner. The desk seed leaves its update in draft over HTTP. Its queued marketing email also observes the recipients' quiet hours.

BuffCore's worker queues its scheduled jobs (`flows.take_pending`, `payments.sync`, `notifications.alerts` and others) only when it starts, so a reset under a running `ape dev` leaves none of them running. For the journeys that wait on one, such as the product-data and payment journeys, seed first (`pnpm ape seed --reset`, then `pnpm ape seed desk`), start `ape dev` after, then run `pnpm test:e2e` with `REACH_E2E_KEEP_SEED=1`: the runner then skips both seed commands and only checks that the servers answer. It reads mail from the last hour, or from `REACH_E2E_SEED_STARTED_AT` (milliseconds since 1970) when you set it to when you seeded. Unset, the runner seeds as above. The waitlist and payments journey (J18) reconnects Stripe through the development simulator, whose test-mode account reports one payment each time it is connected, and waits up to seven minutes for it: Reach reads payments every five minutes (`contacts.read_payments`), then the take starts the flow.

The journeys run once each. A failing journey stores its trace, screenshot, and browser console under `apps/e2e/test-results/`. Run `pnpm --dir apps/e2e test:helpers` for the mail and environment checks without the dev servers.
