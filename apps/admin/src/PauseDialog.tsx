import { ConfirmDialog } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import { ReasonField } from './ReasonField.tsx';
import { useSendingFormat } from './SendingParts.tsx';
import type { SendingDue } from './sending.ts';

export interface PauseDialogProps {
  mode: 'pause' | 'resume';
  workspace: string;
  /** Its owner, by name: who is told. */
  owner: string;
  /** Reach's support address (a setting): pausing tells the team to write to it. */
  supportEmail: string;
  /** What a pause holds, or what a resume lets go: the updates, and the people they go to. */
  due?: SendingDue;
  /**
   * The rule paused it already, on bounces or on spam marks: pausing makes the pause Reach's, which its team can't
   * lift. Nothing else changes, so the dialog says only that and who is told.
   */
  rulePaused?: 'bounced' | 'complained';
  /** The zone the page's times are in. */
  timeZone: string;
  reason: string;
  /** OK was pressed before a reason was given. */
  tried?: boolean;
  busy?: boolean;
  /** The last write failed; nothing changed. */
  failed?: boolean;
  onReason: (reason: string) => void;
  /** Pause or resume, for this reason. */
  onOk: (reason: string) => void;
  /** OK with no reason: the dialog asks for one. */
  onMissing: () => void;
  onCancel: () => void;
}

/**
 * Pause or resume a workspace's sending (C-130). Before it happens: what stops and what still goes,
 * what it holds or lets go and to how many people, who is told and how, and how it's undone. Only
 * an Owner here lifts Reach's pause, never its team. The audit keeps who, when and why, so a reason
 * is asked for both ways; it is for Reach's staff only.
 */
export function PauseDialog(p: PauseDialogProps) {
  const t = useT();
  const f = useSendingFormat(p.timeZone);
  const k = `admin.reach.sending.${p.mode}`;
  const due = {
    updates: p.due?.updates ?? 0,
    people: p.due?.people ?? 0,
    at: p.due ? f.when(p.due.at) : '',
  };
  const told = { owner: p.owner, support: p.supportEmail };
  // Over the rule's pause nothing new stops or waits: only who holds it changes (CONSOLE-05).
  const overRule = p.mode === 'pause' ? p.rulePaused : undefined;
  const changes = overRule
    ? [t(`${k}.overRule`, { rule: overRule }), t(`${k}.told`, told)]
    : p.mode === 'pause'
      ? [t(`${k}.stops`), t(`${k}.goes`), t(`${k}.waits`, due), t(`${k}.told`, told)]
      : [t(`${k}.goes`, due), t(`${k}.stopped`), t(`${k}.told`, told)];
  return (
    <ConfirmDialog
      title={t(overRule ? `${k}.rule.title` : `${k}.title`, { workspace: p.workspace })}
      changes={changes}
      undo={t(`${k}.undo`)}
      recorded
      danger={p.mode === 'pause'}
      busy={p.busy}
      {...(p.failed ? { error: t('admin.reach.sending.failed') } : {})}
      ok={t(overRule ? `${k}.asReach` : `${k}.ok`)}
      onOk={() => (p.reason.trim() ? p.onOk(p.reason.trim()) : p.onMissing())}
      onCancel={p.onCancel}
    >
      <ReasonField
        value={p.reason}
        onChange={p.onReason}
        placeholder={t(`${k}.whyHint`)}
        tried={p.tried}
      />
    </ConfirmDialog>
  );
}
