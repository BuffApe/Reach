import { useT } from '@buffcore/i18n/react';
import { Button } from '@buffcore/ui';
import { EmptyState } from '../../../../design/components/EmptyState.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { ExampleCard, StartsCard } from './EventsData.tsx';
import { EventRows, KeyCard, WhereCard } from './EventsParts.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { SendCard } from './SendCard.tsx';
import { useSize } from './size.tsx';

/** One thing an event carried (C-135): its name in words ("order total"), its value as sent. */
export interface EventProperty {
  name: string;
  value: string;
  /** A link: kept on one line and cut at its end, never broken mid-word. */
  link?: boolean;
}

export interface EventRow {
  id: string;
  /** What happened, in words ("order paid"), never the raw name. */
  name: string;
  /** Who it was about, and what they said ("Hana Okafor · asked us to stop"), one line. */
  detail: string;
  /** When, short (`whenShort`): today's is the hour. */
  time: string;
  test?: boolean;
  /** Whom it was about, as a face before the detail (C-135); a test is about nobody. */
  face?: FacePerson;
  /** What it carried, which her emails can use (C-135); none for an event that carried nothing. */
  properties?: readonly EventProperty[];
  /**
   * An email it started that waits (C-135), in one line ("Thanks for upgrading waits: no plan"),
   * and the template it opens.
   */
  waits?: { text: string; template: string };
}

/**
 * The example to copy in one way of sending (C-135): as shown, her key masked, and as copied, the
 * same code with her whole key in it.
 */
export interface EventExample {
  id: 'curl' | 'fetch';
  shown: string;
  copied: string;
}

/** An event name her product sent, and the flows that are on that it starts (C-135). */
export interface EventStart {
  /** In words ("upgraded"), as the rows say it. */
  event: string;
  /** The flows' names; none when it starts nothing yet. */
  flows: readonly string[];
  /** The flow its row opens, when it starts one. */
  flow?: string;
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
  /**
   * An event to copy, in curl and as `fetch` for her app (C-135): her whole key in it only right
   * after she made it (`newKey`), else `YOUR_KEY`.
   */
  example?: readonly EventExample[];
  /** Which way of sending shows first; curl when left out. */
  exampleShown?: EventExample['id'];
  /** The call that sends one email, a transactional template's, with sample data (C-137). */
  send?: readonly EventExample[];
  /** What each email costs, formatted with `Intl` ("$0.0001"), as the template's cost line says. */
  sendCost?: string;
  /** Which way of sending the call shows first; curl when left out. */
  sendShown?: EventExample['id'];
  /** Each event name her product sent, and the flows it starts (C-135). */
  starts?: readonly EventStart[];
  /** Opens a flow an event starts. */
  onFlow?: (id: string) => void;
  /** Opens the template whose email waits (C-135). */
  onTemplate?: (id: string) => void;
}

/** What her product sent: the last events, and what each one starts. */
function Sent({ p }: { p: EventsViewProps }) {
  return (
    <>
      <EventRows events={p.events} onTemplate={p.onTemplate} />
      {p.starts && p.starts.length > 0 ? <StartsCard starts={p.starts} onFlow={p.onFlow} /> : null}
    </>
  );
}

/** The code to copy: the event, and the call that sends one email (C-137). */
function Code({ p, folded }: { p: EventsViewProps; folded: boolean }) {
  const t = useT();
  return (
    <>
      {p.example && p.example.length > 0 ? (
        <ExampleCard
          examples={p.example}
          first={p.exampleShown}
          whole={Boolean(p.newKey)}
          folded={folded}
          onCopy={p.onCopy}
        />
      ) : null}
      {p.send && p.send.length > 0 ? (
        // The key card above holds the page's one "Make a new key".
        <SendCard
          title={t('app.sendOne.title')}
          lead={t('app.sendOne.body', { rate: p.sendCost ?? '' })}
          examples={p.send}
          first={p.sendShown}
          whole={Boolean(p.newKey)}
          folded={folded}
          offline={p.offline}
          onCopy={p.onCopy}
        />
      ) : null}
    </>
  );
}

/**
 * Connected: the key, where to send, the code to copy, then what her product sent. On a phone,
 * once events have come in, what it sent leads and the code waits behind "Show the code" (C-135):
 * the founder reads what came in; the code is what she hands on.
 */
function Connected({ p }: { p: EventsViewProps }) {
  const t = useT();
  const lead = useSize() === 'phone' && p.events.length > 0;
  return (
    <>
      {lead ? <Sent p={p} /> : null}
      <KeyCard {...p} />
      <WhereCard {...p} />
      <Code p={p} folded={lead} />
      {lead ? null : <Sent p={p} />}
      {p.events.length > 0 && p.onPeople ? (
        <Button variant="secondary" size="lg" onPress={p.onPeople}>
          {t('app.events.people')}
        </Button>
      ) : null}
    </>
  );
}

/**
 * Your product's events (C-009): the key, a test event, and the last events we received. With
 * C-135, an example to copy carrying properties, what each event carried, and what each starts;
 * with C-137, the call that sends one email from her product, beside the event to copy.
 */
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
        <Connected p={p} />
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
