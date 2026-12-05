import { Banner, Button, Chip, DataList, Icon } from '@buffcore/admin-shell';
import { STATUS_WINDOW_MINUTES } from '@buffcore/contracts/ops';
import { useLocale, useT } from '@buffcore/i18n/react';
import type { CSSProperties } from 'react';
import { ago } from './ago.ts';
import { MailSettings, type MailSettingsProps } from './MailSettings.tsx';
import type { Heard, LineStatus, ProviderInput } from './provider-lines.ts';

/** What Reach depends on: mail out (C-096), mail in (C-098), payments (C-094), and the AI. */
export type ProviderKind = ProviderInput['kind'];

/**
 * One service Reach depends on, as the route reads it (C-131): Reach's own facts, and the one state
 * Status gives it (`rowsOf`). Times are ISO; never a key.
 */
export interface ProviderRow extends Omit<ProviderInput, 'inbound'> {
  status: LineStatus;
  /** What Status heard of it in its 15 minutes, for the banner's second line (CONSOLE-11). */
  heard?: Heard;
}

export interface ProvidersViewProps {
  rows: readonly ProviderRow[];
  /** When the services were read, said under the table. */
  checkedAt: string;
  /** The time now, so "12 minutes ago" counts from it. */
  now: string;
  /**
   * What is down or struggling opens Operations › Errors' list: no error group is tied to a service
   * yet, so there is no one group to open.
   */
  onOpenErrors: () => void;
  /** A row opens Operations › Status. */
  onOpenStatus: () => void;
  /** The server's shared domain and footer, read only, under the services (C-139). */
  mail?: MailSettingsProps;
  /**
   * A server with no balances by design (a self-hosted Reach, Q16): payments off is how it runs,
   * said as a fact, never as founders unable to add money (C-144).
   */
  noBalances?: boolean;
}

/** In line with the row's words, whatever the glyph's or the chip's height. */
const inline: CSSProperties = {
  display: 'inline-flex',
  gap: 'var(--space-2)',
  alignItems: 'center',
  verticalAlign: 'middle',
};

/** Status's own word for a state (BuffCore's catalog), and Reach's for one not set up. */
export function useStatusWord() {
  const t = useT();
  return (s: LineStatus) =>
    s === 'off' ? t('admin.reach.providers.state.off') : t(`admin.status.${s}`);
}

/**
 * Healthy and Unknown are words with a glyph; only what needs staff gets a chip. Payments off on a
 * server with no balances is how it runs: a plain word, no chip (C-144).
 */
function State({ status, unused }: { status: LineStatus; unused?: boolean }) {
  const t = useT();
  const word = useStatusWord()(status);
  if (unused) return <span>{t('admin.reach.providers.state.unused')}</span>;
  if (status === 'healthy' || status === 'unknown')
    return (
      <span style={inline}>
        <Icon name={status === 'healthy' ? 'circle-check' : 'circle-help'} />
        {word}
      </span>
    );
  const chip = {
    down: ['error', 'circle-alert'],
    degraded: ['attention', 'triangle-alert'],
    off: ['neutral', 'power'],
  } as const;
  const [tone, icon] = chip[status];
  return (
    <span style={inline}>
      <Chip size="sm" tone={tone} icon={icon}>
        {word}
      </Chip>
    </span>
  );
}

/**
 * The first thing that needs staff, in one sentence per service: what is down, then what struggles
 * (each with what stops for founders, and See errors), what isn't set up, or what runs in test
 * among live ones.
 */
function Exception({
  rows,
  onOpenErrors,
  now,
  noBalances,
}: Pick<ProvidersViewProps, 'rows' | 'onOpenErrors' | 'now' | 'noBalances'>) {
  const t = useT();
  const { locale } = useLocale();
  const failing =
    rows.find((r) => r.status === 'down') ?? rows.find((r) => r.status === 'degraded');
  if (failing) {
    const down = failing.status === 'down';
    return (
      <Banner
        tone={down ? 'error' : 'attention'}
        icon={down ? 'circle-alert' : 'triangle-alert'}
        title={t(`admin.reach.providers.${failing.status}.${failing.kind}`)}
        // Status's own counts as a true second line, so See errors sits between two (CONSOLE-11).
        {...(failing.heard
          ? { children: heardLine(t, locale, failing.kind, failing.heard, now) }
          : {})}
        action={
          <Button variant="ghost" size="sm" iconEnd="chevron-right" onClick={onOpenErrors}>
            {t('admin.reach.providers.seeErrors')}
          </Button>
        }
      />
    );
  }
  const off = rows.find((r) => r.status === 'off');
  if (off)
    return (
      <Banner tone="neutral" icon="power">
        {off.kind === 'payments' && noBalances
          ? t('admin.reach.providers.off.payments.none')
          : t(`admin.reach.providers.off.${off.kind}`)}
      </Banner>
    );
  // One in test among live ones: money or mail that looks real isn't. Email in is never in test.
  const test = rows.find((r) => r.mode === 'test');
  if (test) return <Banner tone="info">{t(`admin.reach.providers.test.${test.kind}`)}</Banner>;
  return null;
}

/** "9 of 9 refused in 15 minutes · last heard 1 minute ago", from what Status heard. */
function heardLine(
  t: ReturnType<typeof useT>,
  locale: string,
  kind: ProviderKind,
  heard: Heard,
  now: string,
): string {
  const counts = t('admin.reach.providers.heard', {
    // Mail in is refused; the AI's are calls; mail out's are messages.
    what: kind === 'email-in' ? 'refused' : kind === 'ai' ? 'calls' : 'other',
    failed: heard.failed,
    total: heard.total,
    minutes: STATUS_WINDOW_MINUTES,
  });
  return heard.at
    ? `${counts} · ${t('admin.reach.providers.lastHeard', { ago: ago(locale, heard.at, now) })}`
    : counts;
}

const caption: CSSProperties = {
  margin: 0,
  color: 'var(--text-muted)',
  fontSize: 'var(--font-size-label)',
};

/**
 * The providers panel on the console's Overview (C-131): each service Reach depends on, which one
 * is in use, the state Status gives it in Status's words, test or live, and when it last worked.
 * A row opens Status. Its last failure waits for BuffCore to tie an error group to a service. It
 * never shows a key or a token.
 */
export function ProvidersView(p: ProvidersViewProps) {
  const t = useT();
  const { locale } = useLocale();
  const none = t('admin.reach.providers.none');
  const when = (at: string) => ago(locale, at, p.now);
  return (
    <div style={{ display: 'grid', gap: 'var(--space-3)' }}>
      <Exception
        rows={p.rows}
        onOpenErrors={p.onOpenErrors}
        now={p.now}
        noBalances={p.noBalances}
      />
      <DataList
        label={t('admin.reach.providers.title')}
        cols={[
          { k: t('admin.reach.providers.service'), w: 'minmax(0,1fr)' },
          { k: t('admin.reach.providers.provider'), w: 'minmax(0,1fr)' },
          { k: t('admin.reach.providers.state'), w: 'minmax(max-content,1fr)' },
          { k: t('admin.reach.providers.mode'), w: 'minmax(max-content,0.6fr)' },
          { k: t('admin.reach.providers.success'), w: 'minmax(max-content,1fr)' },
        ]}
        onRow={() => p.onOpenStatus()}
        rows={p.rows.map((r) => ({
          id: r.kind,
          cells: [
            { v: t(`admin.reach.providers.kind.${r.kind}`) },
            { v: r.provider ?? none },
            {
              v: r.status,
              el: (
                <State
                  status={r.status}
                  unused={p.noBalances && r.kind === 'payments' && r.status === 'off'}
                />
              ),
            },
            { v: r.mode ? t(`admin.reach.providers.mode.${r.mode}`) : none },
            {
              v: r.lastSuccess
                ? ago(locale, r.lastSuccess, p.now, undefined, t('admin.reach.justNow'))
                : none,
              sort: r.lastSuccess,
            },
          ],
        }))}
      />
      <p style={caption}>
        {t('admin.reach.providers.checked', { ago: when(p.checkedAt) })}{' '}
        {t(
          p.noBalances ? 'admin.reach.providers.counts.noPayments' : 'admin.reach.providers.counts',
        )}
      </p>
      {p.mail ? <MailSettings {...p.mail} /> : null}
    </div>
  );
}
