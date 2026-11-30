import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { useState } from 'react';
import {
  type ChartPoint,
  Results,
  type ResultsFigure,
} from '../../../../design/components/Results.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { type ResultsList, ResultsPeople } from './ResultsPeople.tsx';
import { ResultsReplies, type ResultsReply } from './ResultsReplies.tsx';
import { type ResumeAsk, ResumeSheet } from './ResumeSheet.tsx';

export type { ResultsList } from './ResultsPeople.tsx';

export interface UpdateResultsViewProps {
  subject: string;
  /** "Sent Nov 19, 2026 · 287 people", formatted with `Intl` by the route. */
  sent: string;
  /** "Updated Nov 20, 2026, 9:00 AM": when the numbers were last updated. */
  updated?: string;
  /** Delivered, opened, clicked, replies, bounced and what it cost, formatted by the route. */
  figures: readonly ResultsFigure[];
  /** The funnel's steps and the line over days, each with a text alternative. */
  funnel?: readonly ChartPoint[];
  days?: readonly ChartPoint[];
  /** Each count that has people behind it: opened, clicked, replied, bounced, marked as spam. */
  lists?: readonly ResultsList[];
  /** Where replies go and that she can't read them in Reach yet, with the addresses named. */
  repliesNote: string;
  /** The replies, each with what it was taken as (C-023); a conversation opens in the inbox. */
  replies?: readonly ResultsReply[];
  onReply?: (id: string) => void;
  /**
   * Sending is paused: by the bounce rule, with the reason and the numbers, and Resume; or by
   * Reach's team (`by: 'reach'`), which only they resume, so Write to us is the way on (C-130).
   */
  paused?: { title: string; body: string; by?: 'rule' | 'reach' };
  /** What Resume lets go, asked in a sheet before anything goes (SEND-02); `open` shows it asking at first. */
  resume?: ResumeAsk & { open?: boolean };
  /** Writes to Reach's support, when Reach's team paused it. */
  onWrite?: () => void;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onResume: () => void;
  onList?: (id: string) => void;
}

/**
 * Results (C-016, `/flows/send/[id]/results`): delivered, opened, clicked, replies and bounced, each
 * opening the people behind it. The replies show by name with what each was taken as (C-023).
 * When bounces or complaints rise, sending is paused, and this says why, who it stopped emailing,
 * and what keeps going. Resume never sends in one tap: its sheet says what goes first.
 */
export function UpdateResultsView(p: UpdateResultsViewProps) {
  const t = useT();
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [asking, setAsking] = useState(p.resume?.open ?? false);
  return (
    <PageFrame
      title={t('app.results.title')}
      heading={p.subject}
      intro={p.sent}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        p.paused ? (
          p.paused.by === 'reach' ? (
            <Button size="lg" onPress={p.onWrite}>
              {t('app.results.write')}
            </Button>
          ) : (
            <Button size="lg" disabled={p.offline} onPress={() => setAsking(true)}>
              {t('app.results.resume')}
            </Button>
          )
        ) : undefined
      }
    >
      {p.updated ? (
        <Text variant="body-sm" color="text-muted">
          {p.updated}
        </Text>
      ) : null}
      <Results
        figures={p.figures}
        funnel={p.funnel}
        funnelTitle={t('app.results.funnel')}
        funnelAlt={t('app.results.funnelAlt')}
        days={p.days}
        daysTitle={t('app.results.days')}
        daysAlt={t('app.results.daysAlt')}
        paused={p.paused}
        view={view}
        onView={setView}
        chartLabel={t('design.results.chart')}
        tableLabel={t('design.results.table')}
      />
      {p.replies && p.replies.length > 0 ? (
        <ResultsReplies replies={p.replies} onReply={(id) => p.onReply?.(id)} />
      ) : null}
      {p.lists && p.lists.length > 0 ? (
        <ResultsPeople
          title={t('app.results.people')}
          lists={p.lists}
          onList={(id) => p.onList?.(id)}
        />
      ) : null}
      {/* The replies' card already says each is linked to this update: said once (INBOX-21). */}
      {p.replies && p.replies.length > 0 ? null : (
        <Text variant="body-sm" color="text-muted">
          {p.repliesNote}
        </Text>
      )}
      {p.paused && p.paused.by !== 'reach' ? (
        <ResumeSheet
          open={asking}
          ask={p.resume ?? { confirm: t('app.results.resume') }}
          offline={p.offline}
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            p.onResume();
          }}
        />
      ) : null}
    </PageFrame>
  );
}
