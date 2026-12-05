import { useT } from '@buffcore/i18n/react';
import { Button, Sheet } from '@buffcore/ui';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import type { LineOwner } from './LineOwner.tsx';
import { LineRows } from './LineRows.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

/**
 * Whether a line works now, waits for her own domain the first time, or is held: its domain was
 * ready and a record on it changed, so it can't send until that is fixed (C-087).
 */
export type LineStatus = 'ready' | 'waiting' | 'held';

export interface LineRow {
  id: string;
  /** The address, as it is written. */
  address: string;
  /** What it is for, in plain words ("Sales", "Support"). */
  purpose: string;
  status: LineStatus;
  /** Whose it is (C-113): hers, a teammate's own, or the team's. Left out, the row has no face. */
  owner?: LineOwner;
  /** On her own address: the teammate who may send as her now, and until when (`Intl`, by the route). */
  sendAs?: { name: string; until: string | null };
}

/** What the page tells her under its heading, from where her domain stands. */
export type LinesNote = 'shared' | 'waiting' | 'ready';

export interface LinesViewProps {
  rows: readonly LineRow[];
  note: LinesNote;
  /** There is an address she can still add (her domain is ready, or it is how she gets one). */
  canAdd: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onOpen: (id: string) => void;
  /** With no domain ready this goes to connect one; otherwise it adds an address on it. */
  onAdd: () => void;
  /**
   * Keep using Gmail or Outlook (C-099). Given, "Add an address" first asks which: one on her
   * domain, or her mailbox forwarded; `choosing` is that question open.
   */
  onForward?: () => void;
  choosing?: boolean;
  onChoose?: (open: boolean) => void;
  /**
   * A domain whose record changed after it was ready (C-087): its name. The note says its addresses
   * can't send for now and mail to them still arrives; the one action is `onFix`, for whoever may.
   */
  held?: string;
  mailStillArrives?: boolean;
  onFix?: () => void;
}

/** The status the note says of every row (all held, or all waiting for the domain), if one does. */
export function saidByNote(
  p: Pick<LinesViewProps, 'rows' | 'note' | 'held'>,
): LineStatus | undefined {
  const noted: LineStatus | undefined = p.held
    ? 'held'
    : p.note === 'waiting'
      ? 'waiting'
      : undefined;
  return noted && p.rows.every((r) => r.status === noted) ? noted : undefined;
}

/**
 * Lines (C-060, C-113): everything the business talks through, each led by whose it is. The team's
 * shared addresses first, then each person's own. Email addresses only for now; numbers, push and
 * in-app appear when they work.
 */
export function LinesView(p: LinesViewProps) {
  const t = useT();
  const shared = p.rows.filter((r) => r.owner?.kind !== 'you' && r.owner?.kind !== 'mate');
  const own = p.rows.filter((r) => r.owner?.kind === 'you' || r.owner?.kind === 'mate');
  // Only one kind: one card with no head, as the list was before anyone had an address of their own.
  const both = shared.length > 0 && own.length > 0;
  // A row says where it stands only when it isn't ready (PEOPLE-12), and not when every row stands
  // so and the note above already says it.
  const said = saidByNote(p);
  // What Lines is, or what holds it, held under the heading as every pushed page's line (C-144).
  const intro = p.held
    ? t(p.mailStillArrives === false ? 'app.lines.note.heldSend' : 'app.lines.note.held', {
        domain: p.held,
      })
    : t(`app.lines.note.${p.note}`);
  return (
    <PageFrame
      title={t('app.lines.title')}
      intro={intro}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        // A held domain's fix comes before another address: one primary at a time.
        p.held ? (
          p.onFix ? (
            <Button size="lg" disabled={p.offline} onPress={p.onFix}>
              {t('app.lines.fix')}
            </Button>
          ) : undefined
        ) : p.canAdd ? (
          <Button
            size="lg"
            disabled={p.offline}
            onPress={p.onForward ? () => p.onChoose?.(true) : p.onAdd}
          >
            {t('app.lines.add')}
          </Button>
        ) : undefined
      }
    >
      {shared.length > 0 ? (
        <LineRows
          title={both ? t('app.lines.shared') : undefined}
          rows={shared}
          said={said}
          onOpen={p.onOpen}
        />
      ) : null}
      {own.length > 0 ? (
        <LineRows
          title={both ? t('app.lines.own') : undefined}
          rows={own}
          said={said}
          onOpen={p.onOpen}
        />
      ) : null}
      {p.onForward ? (
        <Sheet
          open={Boolean(p.choosing)}
          title={t('app.lines.choose')}
          onClose={() => p.onChoose?.(false)}
          closeLabel={t('app.close')}
        >
          <ChoiceRows
            label={t('app.lines.choose')}
            tap="go"
            options={[
              {
                id: 'own',
                label: t('app.lines.choice.own'),
                sub: t('app.lines.choice.ownSub'),
                icon: 'globe',
              },
              {
                id: 'forward',
                label: t('app.lines.choice.forward'),
                sub: t('app.lines.choice.forwardSub'),
                icon: 'inbox',
              },
            ]}
            onSelect={(id) => (id === 'own' ? p.onAdd() : p.onForward?.())}
          />
        </Sheet>
      ) : null}
    </PageFrame>
  );
}
