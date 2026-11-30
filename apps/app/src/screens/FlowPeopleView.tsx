import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PeopleCard } from './PeopleCard.tsx';

export interface FlowPersonRow {
  id: string;
  name: string;
  /** Where they are and what happens next: "Waiting · the email goes Thursday at 9:00 AM". */
  where: string;
}

export interface FlowPeopleGroup {
  id: string;
  title: string;
  names: readonly string[];
  /** Why each one is here, beside `names` in the same order ("Paid on Nov 18, 2026"); optional. */
  notes?: readonly string[];
  /** "and 35 more": a tap shows `rest`, the people behind the count. */
  more?: string;
  rest?: readonly string[];
}

export interface FlowPeopleViewProps {
  name: string;
  /** "In it now 4 · Finished 14 · Replied 2". */
  counts: string;
  rows: readonly FlowPersonRow[];
  /** Finished and replied, by name, each with the rest counted. */
  groups?: readonly FlowPeopleGroup[];
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
}

/** Names as the card's rows: a face each, and why they are here when it is known. */
const rowsOf = (g: FlowPeopleGroup, names: readonly string[], from = 0) =>
  names.map((name, i) => ({ id: `${g.id}-${from + i}`, name, note: g.notes?.[from + i] }));

/**
 * Who is in a flow (C-068), as UpdatePeopleView's rows (SEND-08): each person in it with their face,
 * the step they are on and what happens next (in their own time), then who finished, who replied
 * and who left early, each a card of faces with the rest counted.
 */
export function FlowPeopleView(p: FlowPeopleViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.flows.people.title')}
      heading={p.name}
      intro={p.counts}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      {p.rows.length === 0 ? (
        <Text color="text-muted">{t('app.flows.people.none')}</Text>
      ) : (
        <PeopleCard rows={p.rows.map((r) => ({ id: r.id, name: r.name, note: r.where }))} />
      )}
      {(p.groups ?? []).map((g) => (
        <PeopleCard
          key={g.id}
          title={g.title}
          rows={rowsOf(g, g.names)}
          more={g.more}
          rest={rowsOf(g, g.rest ?? [], g.names.length)}
        />
      ))}
    </PageFrame>
  );
}
