import { Button, DataList, Icon, Metrics } from '@buffcore/admin-shell';
import { formatList } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import type { CSSProperties } from 'react';
import { DoneLine } from './DoneLine.tsx';
import { PauseDialog, type PauseDialogProps } from './PauseDialog.tsx';
import { useSendingFormat, WithData } from './SendingParts.tsx';
import {
  HELD_REASONS,
  LEVEL_IN,
  LEVELS,
  levelOf,
  type SendingPause,
  type SendingRow,
  stateOf,
} from './sending.ts';
import { ZoneLine } from './ZoneLine.tsx';

export interface WorkspaceSendingViewProps {
  /** Its 7 days, its pause, and what a pause holds. */
  row: SendingRow;
  range: { from: string; to: string };
  /** The zone its days are in, the page's. */
  timeZone: string;
  /** Only an Owner pauses or resumes; anyone else sees why there's no button. */
  canPause: boolean;
  /** What the last pause or resume did, once it worked. */
  done?: 'paused' | 'resumed';
  /** The pause or resume being asked about, over the tab, in the tab's zone. */
  dialog?: Omit<PauseDialogProps, 'timeZone'>;
  onPause: () => void;
  onResume: () => void;
  onDone?: () => void;
}

const muted: CSSProperties = { color: 'var(--text-muted)' };
const caption: CSSProperties = {
  ...muted,
  margin: 0,
  fontSize: 'var(--font-size-caption)',
  lineHeight: 'var(--line-height-caption)',
};
const between: CSSProperties = {
  display: 'flex',
  gap: 'var(--space-3)',
  alignItems: 'center',
  justifyContent: 'space-between',
};

/**
 * A pause is held, not an alarm: one status line where "Its sending is on." stands. Who paused it
 * and when, why (staff's words, or the numbers the rule paused on), what waits and what still
 * goes. An Owner resumes it here; over the rule's pause, they can make it Reach's own.
 */
function PausedLine(p: {
  row: SendingRow;
  pause: SendingPause;
  timeZone: string;
  onResume?: () => void;
  onPause?: () => void;
}) {
  const t = useT();
  const f = useSendingFormat(p.timeZone);
  const { pause, row } = p;
  const when = f.when(pause.at);
  return (
    <div style={{ ...between, alignItems: 'flex-start' }}>
      <div style={{ display: 'grid', gap: 'var(--space-1)' }}>
        <span style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
          <Icon name="pause" />
          {pause.by === 'staff'
            ? t('admin.reach.workspace.sending.pausedStaff', { who: pause.who, when })
            : t(`admin.reach.workspace.sending.pausedRule.${pause.on}`, { when })}
        </span>
        <span>
          {pause.by === 'staff' ? (
            <WithData
              text={(reason) => t('admin.reach.workspace.sending.reason', { reason })}
              data={pause.reason}
            />
          ) : (
            t(`admin.reach.workspace.sending.ruleWhy.${pause.on}`, {
              n: f.count(pause.n),
              sent: f.count(pause.sent),
              level: t('admin.reach.sending.in', LEVEL_IN[pause.on]),
            })
          )}
        </span>
        <span style={muted}>{t('admin.reach.workspace.sending.pausedWhat')}</span>
        {row.due ? (
          <span style={muted}>
            {t('admin.reach.workspace.sending.waiting', {
              updates: row.due.updates,
              people: row.due.people,
              at: f.when(row.due.at),
            })}
          </span>
        ) : null}
      </div>
      <span style={{ display: 'flex', gap: 'var(--space-2)' }}>
        {/* Resume lifts the pause; this only makes it Reach's, so it is the quieter of the two (CONSOLE-05). */}
        {p.onPause ? (
          <Button variant="ghost" size="sm" icon="pause" onClick={p.onPause}>
            {t('admin.reach.sending.pause.asReach')}
          </Button>
        ) : null}
        {p.onResume ? (
          <Button variant="secondary" size="sm" icon="play" onClick={p.onResume}>
            {t('admin.reach.sending.resume.ok')}
          </Button>
        ) : null}
      </span>
    </div>
  );
}

/**
 * Sending on: plainly, or near a level or over it, which one and by how much. On, but held whole
 * until money is added, says so in body ink, since nothing goes (CONSOLE-06): the answer to "my
 * newsletter didn't go out", as the Balance tab gives it.
 */
function OnLine({ row, timeZone }: { row: SendingRow; timeZone: string }) {
  const t = useT();
  const f = useSendingFormat(timeZone);
  if (row.held.cost > 0)
    return (
      <span>{t('admin.reach.workspace.sending.onHeldCost', { held: f.count(row.held.cost) })}</span>
    );
  const state = stateOf(row);
  if (state !== 'near' && state !== 'over')
    return <span style={muted}>{t('admin.reach.workspace.sending.on')}</span>;
  const level = levelOf(row);
  const n = level === 'bounced' ? row.bounced : row.complained;
  return (
    <span>
      {t(`admin.reach.workspace.sending.${state}.${level}`, {
        rate: f.rate(n, row.sent, level === 'bounced' ? 1 : 2),
        limit: f.level(LEVELS[level]),
      })}
    </span>
  );
}

/**
 * A workspace's Sending tab on its page (C-130): its 7 days by day, what the gate held and why,
 * whether its sending is paused, by whom, when and why, and what the pause holds. An Owner pauses
 * or resumes it here; only they lift Reach's pause, never its team.
 */
export function WorkspaceSendingView(p: WorkspaceSendingViewProps) {
  const t = useT();
  const { locale } = useLocale();
  const f = useSendingFormat(p.timeZone);
  const { row } = p;
  const last = new Date(Date.parse(p.range.to) - 1).toISOString();
  const held = HELD_REASONS.filter((k) => row.held[k] > 0).map((k) =>
    t(`admin.reach.workspace.sending.held.${k}`, { count: row.held[k] }),
  );
  // Only the days something happened, newest first; the quiet ones are one caption (CONSOLE-19).
  const days = [...row.days]
    .reverse()
    .filter((d) => d.sent + d.held + d.bounced + d.complained > 0);
  const quiet = row.days.length - days.length;
  return (
    <div style={{ display: 'grid', gap: 'var(--space-4)' }}>
      {p.done ? (
        <DoneLine {...(p.onDone ? { onDismiss: p.onDone } : {})}>
          {t(`admin.reach.workspace.sending.done.${p.done}`, {
            workspace: row.workspace,
            owner: row.owner,
          })}
        </DoneLine>
      ) : null}
      {row.pause ? (
        <PausedLine
          row={row}
          pause={row.pause}
          timeZone={p.timeZone}
          {...(p.canPause
            ? { onResume: p.onResume, ...(row.pause.by === 'rule' ? { onPause: p.onPause } : {}) }
            : {})}
        />
      ) : (
        <div style={between}>
          <OnLine row={row} timeZone={p.timeZone} />
          {p.canPause ? (
            <Button variant="secondary" size="sm" icon="pause" onClick={p.onPause}>
              {t('admin.reach.sending.pause.ok')}
            </Button>
          ) : null}
        </div>
      )}
      {p.canPause ? null : (
        <p style={{ ...muted, display: 'flex', gap: 'var(--space-2)', margin: 0 }}>
          <Icon name="shield-check" />
          {t('admin.reach.workspace.sending.ownersOnly')}
        </p>
      )}
      <Metrics
        label={t('admin.reach.sending.totals', { from: f.day(p.range.from), to: f.day(last) })}
        items={[
          {
            label: t('admin.reach.sending.sent'),
            value: f.count(row.sent),
            detail:
              held.length > 0
                ? t('admin.reach.workspace.sending.held', { list: formatList(locale, held) })
                : t('admin.reach.sending.sent.held', { held: 0 }),
          },
          {
            label: t('admin.reach.sending.bounced'),
            value: f.rate(row.bounced, row.sent, 1),
            detail: t('admin.reach.sending.level', { level: f.level(LEVELS.bounced) }),
          },
          {
            label: t('admin.reach.sending.complained'),
            value: f.rate(row.complained, row.sent, 2),
            detail: t('admin.reach.sending.level', { level: f.level(LEVELS.complained) }),
          },
        ]}
      />
      {days.length > 0 ? <ZoneLine timeZone={p.timeZone} /> : null}
      {days.length > 0 ? (
        <DataList
          label={t('admin.reach.workspace.sending.byDay')}
          cols={[
            { k: t('admin.reach.workspace.sending.day'), w: 'minmax(0,2fr)' },
            { k: t('admin.reach.sending.sent'), w: 'minmax(0,1fr)', end: true },
            { k: t('admin.reach.sending.held'), w: 'minmax(0,1fr)', end: true },
            { k: t('admin.reach.sending.bounced'), w: 'minmax(0,1fr)', end: true },
            { k: t('admin.reach.sending.complained'), w: 'minmax(0,1.2fr)', end: true },
          ]}
          rows={days.map((d) => ({
            id: d.day,
            cells: [
              // Noon UTC is the same day in every zone the console's staff are in.
              { v: f.day(`${d.day}T12:00:00Z`, true), sort: d.day },
              { v: f.count(d.sent), sort: d.sent },
              { v: f.count(d.held), sort: d.held },
              { v: f.count(d.bounced), sort: d.bounced },
              { v: f.count(d.complained), sort: d.complained },
            ],
          }))}
        />
      ) : null}
      {quiet > 0 ? (
        <p style={caption}>
          {days.length > 0
            ? t('admin.reach.workspace.sending.quietDays', { n: quiet })
            : t('admin.reach.workspace.sending.quietWeek')}
        </p>
      ) : null}
      {p.dialog ? <PauseDialog timeZone={p.timeZone} {...p.dialog} /> : null}
    </div>
  );
}
