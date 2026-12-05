// The services Reach depends on (C-131), where the Owners meet them. Each scene builds one Status
// answer (BuffCore's lines, and Reach's one line, Email in) and draws it twice: on Operations ›
// Status with `StatusView`, and on the Overview, where BuffCore's card and Reach's panel both read
// it (`rowsOf`), so a service has one state on every screen. A Down line emails and pushes the
// Owners. Sample times; never a key.
import { inboundLine, rowsOf } from '../apps/admin/src/provider-lines.ts';
import {
  before,
  development,
  failing,
  mailInDegraded,
  mailInDown,
  mailInOff,
  paymentsOff,
  paymentsTest,
  type Scenario,
  working,
} from './data/console-providers.ts';
import { READ_AT } from './data/console-workspaces.ts';
import { type HostMail, hostMail } from './data/mail-from-you.ts';
import { type Scene, tap } from './scene-kit.ts';
import { overview } from './scenes-console-frame.ts';

const scene = (key: string, title: string, view: string, props: Record<string, unknown>) =>
  ({ key, title: `Console · ${title}`, surface: 'admin', view, props }) as Scene;

const seconds = (n: number) => new Date(Date.parse(READ_AT) - n * 1000).toISOString();

/** Operations › Status as BuffCore reads it for this scenario, with Reach's line under "Reach". */
function statusOf({ services, reading }: Scenario) {
  const payments = services.find((s) => s.kind === 'payments');
  const mailIn = services.find((s) => s.kind === 'email-in');
  const inbound = mailIn?.inbound;
  const inState = inboundLine(mailIn?.provider, inbound);
  // When the hook last heard anything, taken in or not: what Reach's check gives as `lastSeenAt`.
  const heard = reading.heardAt ?? mailIn?.lastSuccess;
  return {
    checkedAt: READ_AT,
    processes: [
      { key: 'api', name: 'API', status: 'healthy', lastSeenAt: seconds(4) },
      { key: 'worker', name: 'Worker', status: 'healthy', lastSeenAt: seconds(9) },
    ],
    stores: [
      { key: 'database', status: 'healthy' },
      { key: 'redis', status: 'healthy' },
    ],
    traffic: [
      { key: 'anthropic', name: 'Anthropic', kind: 'ai', ...reading.ai },
      {
        key: 'email',
        name: 'Amazon SES',
        kind: 'email',
        ...reading.email,
        lastTest: { at: before(3 * 24 * 60), ok: true },
      },
      { key: 'push', name: 'Expo', kind: 'push', status: 'unknown', total: 0, failed: 0 },
    ],
    backups: [
      {
        kind: 'backup',
        status: 'healthy',
        lastRunAt: before(380),
        lastOkAt: before(380),
        reason: null,
      },
      {
        kind: 'restore_test',
        status: 'healthy',
        lastRunAt: before(3 * 24 * 60),
        lastOkAt: before(3 * 24 * 60),
        reason: null,
      },
    ],
    modules: [
      {
        key: 'payments',
        name: 'Payments',
        lines: [
          {
            key: 'payments.events',
            name: 'Stripe events',
            status: reading.stripe,
            // `@buffcore/payments` gives its mode as the line's value.
            ...(reading.stripe === 'off'
              ? {}
              : { value: payments?.mode === 'test' ? 'Test' : 'Live', lastSeenAt: seconds(40) }),
          },
        ],
      },
      {
        key: 'reach',
        name: 'Reach',
        lines: [
          {
            key: 'reach.email-in',
            name: 'Email in',
            status: inState,
            // What it heard in the last 15 minutes, in the check's words (`reach.status.emailIn.*`).
            ...(inState === 'off' || !inbound
              ? {}
              : {
                  value:
                    inbound.failed > 0
                      ? `${inbound.failed} of ${inbound.total} refused in 15 minutes`
                      : `${inbound.total} received in 15 minutes`,
                  lastSeenAt: heard ?? null,
                }),
          },
        ],
      },
    ],
    onRefresh: tap,
  };
}

/** Where the scenario runs, for the console's bar, when it isn't production. */
const envOf = (s: Scenario) => (s.env ? { env: s.env } : {});

/**
 * The Overview: BuffCore's card from the same answer (its Email and AI lines), then the panel. The
 * card has a line only for a channel with a service on, so an Off channel has none. Under the
 * services, the server's mail settings (C-139): our cloud's, development's default, or `mail`.
 */
export const onOverview = (key: string, title: string, s: Scenario, mail?: HostMail) => {
  const settings: HostMail =
    mail ?? (s.env === 'development' ? hostMail.development : hostMail.cloud);
  const status = statusOf(s);
  const card = { ai: s.reading.ai.status, email: s.reading.email.status } as Record<string, string>;
  return scene(key, title, 'OverviewWithPanels', {
    ...overview,
    ...envOf(s),
    status: overview.status
      .filter((line) => card[line.key] !== 'off')
      .map((line) => ({ ...line, status: card[line.key] ?? line.status })),
    providers: {
      rows: rowsOf(s.services, status as Parameters<typeof rowsOf>[1]),
      checkedAt: before(1),
      now: READ_AT,
      onOpenErrors: tap,
      onOpenStatus: tap,
      mail: settings,
      ...(s.balances === false ? { noBalances: true } : {}),
    },
  });
};

const onStatus = (key: string, title: string, s: Scenario) =>
  scene(key, title, 'StatusView', { ...statusOf(s), ...envOf(s) });

export const providerScenes: Scene[] = [
  onOverview('console-providers', 'Services Reach depends on, all healthy', working),
  onOverview('console-providers-failing', 'Services, email out down', failing),
  onOverview('console-providers-off', 'Services, payments not set up', paymentsOff),
  onOverview('console-providers-test', 'Services, in development', development),
  onOverview('console-providers-mixed', 'Services, payments in test mode', paymentsTest),
  onOverview('console-providers-mail-in-down', 'Services, email in down', mailInDown),
  onOverview('console-providers-mail-in-degraded', 'Services, email in struggling', mailInDegraded),
  onStatus('console-status', 'Operations › Status, with Reach’s line', working),
  onStatus('console-status-failing', 'Operations › Status, email out down', failing),
  onStatus('console-status-off', 'Operations › Status, payments not set up', paymentsOff),
  onStatus('console-status-mail-in-down', 'Operations › Status, email in down', mailInDown),
  onStatus('console-status-mail-in-off', 'Operations › Status, email in not set up', mailInOff),
  onStatus(
    'console-status-mail-in-degraded',
    'Operations › Status, email in struggling',
    mailInDegraded,
  ),
];

export const providerFlows = [
  {
    key: 'staff-see-a-provider-fail',
    title: 'The Owners see a service fail',
    steps: [
      {
        scene: 'console-providers',
        caption: 'Every service Reach depends on: in use, healthy, live.',
      },
      {
        scene: 'console-providers-failing',
        caption:
          'Amazon SES fails every send: the card says Email Down, and the panel says what stops. See errors opens Operations › Errors.',
      },
      {
        scene: 'console-status-failing',
        caption: 'All status: Amazon SES is Down, and the Owners got an email and a push.',
      },
    ],
  },
  {
    key: 'owners-paged-for-email-in',
    title: 'The Owners are paged for Email in',
    steps: [
      {
        scene: 'console-providers-mail-in-down',
        caption:
          'An email and a push say Email in is down. The card still says Email Healthy, since its Email is sends; the panel says what stops.',
      },
      {
        scene: 'console-status-mail-in-down',
        caption: 'All status: Reach’s Email in line is Down, with what it heard and when.',
      },
      {
        scene: 'console-providers-mail-in-degraded',
        caption: 'Some mail not taken in is Degraded: worth a look, and it pages nobody.',
      },
    ],
  },
];
