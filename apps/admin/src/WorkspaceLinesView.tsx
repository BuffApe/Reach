import { Chip, DataList, EmptyState, Icon } from '@buffcore/admin-shell';
import { formatDate } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { StateLine } from './StateLine.tsx';

/** One of a workspace's addresses, as Reach's staff see it (C-128). */
export interface WorkspaceLine {
  id: string;
  address: string;
  /** Whose it is: a member by name, or the whole team. */
  owner: { kind: 'team' } | { kind: 'member'; name: string };
  /** What it is for, in the workspace's own words ("Sales", "Support"). */
  purpose: string;
  /** Ready once its domain is; until then it waits. */
  status: 'ready' | 'waiting';
}

export interface WorkspaceLinesViewProps {
  lines: readonly WorkspaceLine[];
  /** Its domain while it is still being checked, which its own addresses wait for. */
  waitingDomain?: string;
  /** Since when the domain has waited. */
  waitingSince?: string;
  /** The zone the date is in: the page's. */
  timeZone?: string;
  /** The shared address it sends from until it has addresses of its own. */
  shared: string;
}

/** Ready is plain words and a glyph; only a line that waits gets a chip, since it's the exception. */
function Status({ status }: { status: WorkspaceLine['status'] }) {
  const t = useT();
  if (status === 'waiting')
    return (
      <Chip size="sm" tone="neutral" icon="clock">
        {t('admin.reach.workspace.lines.status.waiting')}
      </Chip>
    );
  return (
    <span style={{ display: 'inline-flex', gap: 'var(--space-2)', alignItems: 'center' }}>
      <Icon name="circle-check" />
      {t('admin.reach.workspace.lines.status.ready')}
    </span>
  );
}

/**
 * A workspace's Lines tab on its account page (C-128): each address, whose it is, what it is for,
 * and whether its domain is ready. The addresses are contact data: the page around the tab says
 * the read is recorded, once.
 */
export function WorkspaceLinesView(p: WorkspaceLinesViewProps) {
  const t = useT();
  const { locale } = useLocale();
  // When every address waits for the domain, the line says it once and the rows don't repeat it.
  const allWait =
    !!p.waitingDomain && p.lines.length > 0 && p.lines.every((l) => l.status === 'waiting');
  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
      {/* A domain that waits is held: one calm line, never a tinted box (CONSOLE-13). */}
      {p.waitingDomain ? (
        <StateLine icon="clock">
          {p.waitingSince
            ? t('admin.reach.workspace.lines.waitingSince', {
                domain: p.waitingDomain,
                since: formatDate(locale, p.waitingSince, {
                  month: 'short',
                  day: 'numeric',
                  ...(p.timeZone ? { timeZone: p.timeZone } : {}),
                }),
              })
            : t('admin.reach.workspace.lines.waiting', { domain: p.waitingDomain })}
        </StateLine>
      ) : null}
      <DataList
        label={t('admin.reach.workspace.lines.title')}
        cols={[
          { k: t('admin.reach.workspace.lines.address'), w: 'minmax(0,2fr)' },
          { k: t('admin.reach.workspace.lines.owner'), w: 'minmax(0,1fr)' },
          { k: t('admin.reach.workspace.lines.purpose'), w: 'minmax(0,1fr)' },
          ...(allWait ? [] : [{ k: t('admin.reach.workspace.lines.status'), w: 'minmax(0,1fr)' }]),
        ]}
        rows={p.lines.map((l) => ({
          id: l.id,
          cells: [
            { v: l.address },
            {
              v:
                l.owner.kind === 'member'
                  ? l.owner.name
                  : t('admin.reach.workspace.lines.owner.team'),
            },
            { v: l.purpose },
            ...(allWait ? [] : [{ v: l.status, el: <Status status={l.status} /> }]),
          ],
        }))}
        empty={
          <EmptyState icon="mail" title={t('admin.reach.workspace.lines.empty.title')}>
            {t('admin.reach.workspace.lines.empty.body', { shared: p.shared })}
          </EmptyState>
        }
      />
    </div>
  );
}
