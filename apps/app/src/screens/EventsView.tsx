import { useT } from '@buffcore/i18n/react';
import { Button } from '@buffcore/ui';
import { EmptyState } from '../../../../design/components/EmptyState.tsx';
import { EventRows, KeyCard, WhereCard } from './EventsParts.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface EventRow {
  id: string;
  /** What happened, in words ("order paid"), never the raw name. */
  name: string;
  /** Who it was about, and what they said ("Hana Okafor · asked us to stop"), one line. */
  detail: string;
  /** When, short (`whenShort`): today's is the hour. */
  time: string;
  test?: boolean;
}

export interface EventsViewProps {
  /** Your product is connected: it has a key. */
  hasSource: boolean;
  /** The product's name. */
  source: string;
  /** The key as the screen keeps it: "Ends 3f9a · made Nov 14". */
  keyText: string;
  /** The whole key, right after it was made: shown once, to copy. */
  newKey?: string;
  /** Where her product sends its events (the ingest address), to copy. */
  ingest: string;
  events: readonly EventRow[];
  load?: Load;
  offline?: boolean;
  /** The step back, to choosing where from. */
  onBack: () => void;
  /** Close the task, back to People. */
  onClose: () => void;
  onRetry?: () => void;
  onCreate: () => void;
  /** Stop the key and make another, once she said yes in the sheet. */
  onNewKey?: () => void;
  onCopy?: (text: string) => void;
  onTest: () => void;
  /** The way forward once events have arrived: on to the people list. */
  onPeople?: () => void;
}

/** Your product's events (C-009): the key, a test event, and the last events we received. */
export function EventsView(p: EventsViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.events.bar')}
      heading={p.hasSource ? p.source : undefined}
      onBack={p.onBack}
      onClose={p.onClose}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        p.hasSource ? (
          <Button size="lg" disabled={p.offline} onPress={p.onTest}>
            {t('app.events.test')}
          </Button>
        ) : undefined
      }
    >
      {p.hasSource ? (
        <>
          <KeyCard {...p} />
          <WhereCard {...p} />
          <EventRows events={p.events} />
          {p.events.length > 0 && p.onPeople ? (
            <Button variant="secondary" size="lg" onPress={p.onPeople}>
              {t('app.events.people')}
            </Button>
          ) : null}
        </>
      ) : (
        <EmptyState
          icon="sprout"
          title={t('app.events.empty.title')}
          body={t('app.events.empty.body')}
          actionLabel={t('app.events.create')}
          onAction={p.onCreate}
        />
      )}
    </PageFrame>
  );
}
