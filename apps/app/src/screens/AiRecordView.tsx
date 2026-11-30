import { useT } from '@buffcore/i18n/react';
import { Button, type IconName, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { AiRecordRow, type RecordStatus } from '../../../../design/components/Dial.tsx';
import { EmptyState } from '../../../../design/components/EmptyState.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';
import { AiOffLine, AiOnToast } from './AiOffLine.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { useSize } from './size.tsx';

/** What became of one thing the AI did, as its thread has it now. */
export type RecordResult =
  | 'sorted'
  | 'filed'
  | 'put-back'
  | 'changed'
  | 'unsure'
  | 'waiting'
  | 'in-reply'
  | 'sent'
  | 'put-away'
  | 'failed'
  | 'not-offered';

/** One thing the AI did: a sort or a draft about one mail, formatted by the route. */
export interface RecordRow {
  id: string;
  /** Who the mail was from: their face and name lead the row. */
  name: string;
  hue?: number;
  /** "Sorted as a sales lead", "Drafted a reply". */
  what: string;
  /** What it went on: the mail itself, or what she taught it ("From your sharing help page"). */
  used: string;
  cost: string;
  time: string;
  result: RecordResult;
  /** "Filed", "Sent by Maya", "Waiting for you". */
  resultLabel: string;
  /** A mail it filed, still filed: it can be put back in the inbox. */
  undo?: boolean;
  /** Its conversation, which the row opens; left out when there's no mail to open. */
  conv?: string;
}

/** The rows of one day, newest first: "Today", "Yesterday", "Wednesday, Nov 18". */
export interface RecordDay {
  id: string;
  label: string;
  rows: readonly RecordRow[];
}

/** A mail just put back, said for a few seconds, with Open it when there's a mail to open. */
export interface RecordToast {
  name: string;
  conv?: string;
}

export interface AiRecordViewProps {
  /** The owner switched the AI off: who and when ("8:20 AM"). Its switch is on More › The AI. */
  off?: { name: string; time: string };
  owner: boolean;
  /** The owner turns it back on from the off line (HOME-11). */
  onOn?: () => void;
  /** It was just turned back on here: said for a few seconds, with Undo. */
  backOn?: boolean;
  /** Undo: off again. */
  onOff?: () => void;
  /** This week's totals: the cost, what it did, and what left the balance, formatted with `Intl`. */
  week?: { cost: string; line: string; drawn: string };
  days: readonly RecordDay[];
  /** Rows not shown yet: Show more adds them. */
  earlier: number;
  toast?: RecordToast;
  load?: Load;
  offline?: boolean;
  /** Back to More › The AI, where its switch and its dials are. */
  onBack: () => void;
  onRetry?: () => void;
  /** Puts a filed mail back in the inbox. */
  onUndo: (id: string) => void;
  onEarlier: () => void;
  /** Opens a row's mail. */
  onOpen: (conv: string) => void;
  onDismiss?: () => void;
}

/** Each result as a glyph and how it reads: done, taken back, or waiting on a person. */
const RESULT: Record<RecordResult, { icon: IconName; status: RecordStatus }> = {
  sorted: { icon: 'tag', status: 'done' },
  filed: { icon: 'inbox', status: 'done' },
  'put-back': { icon: 'undo-2', status: 'undone' },
  changed: { icon: 'pencil', status: 'undone' },
  unsure: { icon: 'circle-help', status: 'waits' },
  waiting: { icon: 'clock', status: 'waits' },
  'in-reply': { icon: 'pen-line', status: 'done' },
  sent: { icon: 'check', status: 'done' },
  'put-away': { icon: 'x', status: 'undone' },
  failed: { icon: 'circle-alert', status: 'undone' },
  'not-offered': { icon: 'minus', status: 'undone' },
};

function Toasts(p: AiRecordViewProps) {
  const t = useT();
  const s = p.toast;
  if (p.backOn) return <AiOnToast show onUndo={p.onOff} onDismiss={p.onDismiss} />;
  if (!s) return null;
  const conv = s.conv;
  const item = {
    id: 'back',
    message: t('app.aiRecord.back', { name: s.name }),
    ...(conv ? { actionLabel: t('app.aiRecord.open'), onAction: () => p.onOpen(conv) } : {}),
  };
  return <ToastHost toasts={[item]} onDismiss={() => p.onDismiss?.()} aboveTabs />;
}

/** The AI switched off: who and when, that what it did stays, and for the owner, Turn the AI back on. */
function OffCard(p: AiRecordViewProps) {
  const t = useT();
  if (!p.off) return null;
  return (
    <Card title={t('app.aiRecord.off.title')}>
      <AiOffLine
        words={t('app.aiRecord.off', p.off)}
        offline={p.offline}
        onOn={p.owner ? p.onOn : undefined}
      />
    </Card>
  );
}

/** A sort or a filing already says what became of it ("Sorted as a sales lead"): no word repeats it. */
const SAID: ReadonlySet<RecordResult> = new Set(['sorted', 'filed']);

/** One day's card: its rows edge to edge, each opening its mail. */
function DayCard({ day, p, desk }: { day: RecordDay; p: AiRecordViewProps; desk: boolean }) {
  const t = useT();
  return (
    <Card title={day.label} flush>
      <View style={styles.rows}>
        {day.rows.map((r, i) => {
          const conv = r.conv;
          return (
            <AiRecordRow
              key={r.id}
              name={r.name}
              hue={r.hue}
              what={r.what}
              used={r.used}
              cost={r.cost}
              time={r.time}
              icon={RESULT[r.result].icon}
              status={RESULT[r.result].status}
              statusLabel={SAID.has(r.result) ? undefined : r.resultLabel}
              divider={i > 0}
              density={desk ? 'desk' : 'phone'}
              onPress={conv ? () => p.onOpen(conv) : undefined}
              undoLabel={r.undo && !p.offline ? t('app.aiRecord.undo') : undefined}
              onUndo={() => p.onUndo(r.id)}
            />
          );
        })}
      </View>
    </Card>
  );
}

/**
 * What the AI did (C-032, More › The AI › What it did): this week's cost and what left the balance,
 * then every sort and draft by day, newest first, each led by the sender's face, with what it went
 * on, what became of it, its cost and its time; a row opens its mail, and a mail it filed can be put
 * back. In the first release nothing here was sent by the AI: a draft goes only when a person sends.
 */
export function AiRecordView(p: AiRecordViewProps) {
  const t = useT();
  const desk = useSize() !== 'phone';
  return (
    <PageFrame
      title={t('app.aiRecord.title')}
      intro={t('app.aiRecord.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      width={desk ? 'reading' : undefined}
      overlay={<Toasts {...p} />}
    >
      <OffCard {...p} />
      {p.week ? (
        <Card title={t('app.aiRecord.week')}>
          <Figure tone="strong" size="lg">
            {p.week.cost}
          </Figure>
          <View style={styles.week}>
            <Text>{p.week.line}</Text>
            <Text variant="body-sm" color="text-muted">
              {p.week.drawn}
            </Text>
          </View>
        </Card>
      ) : null}
      {p.days.length === 0 ? (
        <EmptyState
          icon="list-checks"
          title={t('app.aiRecord.none.title')}
          body={t('app.aiRecord.none.body')}
        />
      ) : (
        p.days.map((d) => <DayCard key={d.id} day={d} p={p} desk={desk} />)
      )}
      {p.earlier > 0 ? (
        <Button variant="secondary" disabled={p.offline} onPress={p.onEarlier}>
          {t('app.aiRecord.earlier', { n: p.earlier })}
        </Button>
      ) : null}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  week: { gap: theme.space['space-1'] },
  rows: { marginTop: -theme.space['space-2'], paddingBottom: theme.space['space-1'] },
}));
