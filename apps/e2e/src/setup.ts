import { execSync } from 'node:child_process';
import { requireFixtureMode, root, targets } from './environment.ts';

async function checkServer(url: URL) {
  const response = await fetch(url, {
    redirect: 'manual',
    signal: AbortSignal.timeout(5000),
  }).catch(() => null);
  if (!response?.ok) {
    throw new Error(`Expected ape dev at ${url.href}. Start the local servers with pnpm dev.`);
  }
  await response.body?.cancel();
}

/** How far back a kept seed's mail is read, unless REACH_E2E_SEED_STARTED_AT says when the seed ran. */
const KEPT_SEED_MAIL_MS = 60 * 60_000;

/**
 * Whether this run keeps the seed the person made (REACH_E2E_KEEP_SEED=1), and from when the journeys read
 * mail (REACH_E2E_SEED_STARTED_AT). A kept seed ran before `ape dev` started, so its mail is older than
 * this run: the last hour's, unless the person said when. Otherwise the run seeds now, and the outbox keeps
 * old files across a reset, so the journeys read only mail written after this point.
 */
export function keepsSeed(env: NodeJS.ProcessEnv, now: number): boolean {
  const keep = env.REACH_E2E_KEEP_SEED === '1';
  if (!keep) env.REACH_E2E_SEED_STARTED_AT = String(now);
  else env.REACH_E2E_SEED_STARTED_AT ??= String(now - KEPT_SEED_MAIL_MS);
  return keep;
}

/**
 * Checks that the servers answer, then seeds. BuffCore's worker queues its schedules only when it starts
 * (BuffCore request 2026-12-03-reach-seed-reset-drops-schedules), so a reset under a running `ape dev`
 * leaves no scheduled job running (flows.take_pending, payments.sync, notifications.alerts and others).
 * For the journeys that need one, the person seeds first (`pnpm ape seed --reset`, then
 * `pnpm ape seed desk`), starts `ape dev` after, then runs `pnpm test:e2e` with REACH_E2E_KEEP_SEED=1:
 * this setup then skips both seed commands and only checks that the servers answer.
 */
export default async function setup() {
  requireFixtureMode(process.env);
  await Promise.all([
    checkServer(new URL('/health', targets.api)),
    checkServer(new URL('/dev/emails', targets.api)),
    checkServer(targets.app),
    checkServer(targets.admin),
  ]);

  if (keepsSeed(process.env, Date.now())) return;

  // The desk sample builds on the account BuffCore's minimal seed makes, so that goes first.
  for (const command of ['pnpm ape seed --reset', 'pnpm ape seed desk']) {
    execSync(command, {
      cwd: root,
      env: {
        ...process.env,
        APE_ENV: 'development',
        APE_API_URL: targets.api.origin,
        APE_APP_URL: targets.app.origin,
        APE_ADMIN_URL: targets.admin.origin,
      },
      stdio: 'inherit',
      timeout: 120_000,
    });
  }
}
