import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import type { EventExample } from './EventsView.tsx';
import { SendCard } from './SendCard.tsx';
import type { TemplateViewProps } from './TemplateView.tsx';

/** Sending it from her product (C-137): its own call to copy, or, on one for marketing, none. */
export interface TemplateSend {
  /** Its call: its name, a sample person, its variables as data. None on a marketing template. */
  examples?: readonly EventExample[];
  /** Her whole key is in the call: she just made it. Left out, it says `YOUR_KEY`. */
  whole?: boolean;
  /** Which way of sending shows first; curl when left out. */
  shown?: EventExample['id'];
  /** The flows that already send it, by name as a list, and how many: the call is for the rest. */
  flows?: { names: string; count: number };
  /** What each email costs, formatted with `Intl` ("$0.0001"). */
  cost?: string;
}

/** One line of Last sent: where they came from, who got the last, and how many. */
export interface LastSentRow {
  id: string;
  /** "From your product", or the flow that sent them. */
  label: string;
  /** "The last to Tomas Rivera, 4:19 AM". */
  help: string;
  /** How many, through `Intl`. */
  count: string;
}

/** Last sent: one period for every count on it ("Since Nov 14"), then a row for each place. */
export interface LastSentCard {
  period: string;
  rows: readonly LastSentRow[];
}

/** A template her product can send has a call; any other says why not, in one line. */
export const hasCall = (send?: TemplateSend) => Boolean(send?.examples?.length);

/**
 * Send from your product (C-137): on a template for receipts, codes and resets, its own call to
 * copy, opened by the flow that already sends it when one does, so nobody gets it twice. Any other
 * has no card: one line under the test says it goes out where consent is checked (`NoCall`).
 */
export function ProductSend({ p }: { p: TemplateViewProps }) {
  const t = useT();
  if (!p.send?.examples || p.send.examples.length === 0) return null;
  const { flows, cost = '' } = p.send;
  return (
    <SendCard
      title={t('app.tpl.send.title')}
      flowLine={
        flows ? t('app.tpl.send.flow', { flow: flows.names, count: flows.count }) : undefined
      }
      lead={t('app.tpl.send.body', { name: p.name, line: p.line, rate: cost })}
      examples={p.send.examples}
      first={p.send.shown}
      whole={p.send.whole}
      offline={p.offline}
      onCopy={p.onCopy}
      onNewKey={p.onNewKey}
    />
  );
}

/** On a template her product can't send (marketing, a newsletter): why, in one muted line. */
export function NoCall({ send }: { send?: TemplateSend }) {
  const t = useT();
  if (!send || hasCall(send)) return null;
  return (
    <Text variant="body-sm" color="text-muted">
      {t('app.tpl.send.not')}
    </Text>
  );
}

/**
 * Last sent (C-137): how many it sent from each place, her product's included, over one period said
 * once at the head's end, each with who got the last one by name; the counts at the end in tabular
 * figures.
 */
export function LastSent({ card, desk }: { card?: LastSentCard; desk: boolean }) {
  const t = useT();
  if (!card || card.rows.length === 0) return null;
  return (
    <Card title={t('app.tpl.lastSent')} meta={card.period}>
      <FactRows
        ends
        desk={desk}
        facts={card.rows.map((r) => ({
          id: r.id,
          label: r.label,
          value: r.count,
          help: r.help,
          tabular: true,
        }))}
      />
    </Card>
  );
}
