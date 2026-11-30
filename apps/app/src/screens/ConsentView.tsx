import { useT } from '@buffcore/i18n/react';
import { ApprovalCard } from '../../../../design/components/ApprovalCard.tsx';
import { Card } from '../../../../design/components/Card.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { Audience, type FlowAudience } from './FlowAudience.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface ConsentCount {
  /** "Agreed", "Said no", "Asked us to stop" or "Hasn't answered". */
  label: string;
  /** Formatted with `Intl`. */
  count: string;
}

export interface ConsentGroup {
  /** "Email"; "Texts" once texting is on (release 1 is email only). */
  channel: string;
  counts: readonly ConsentCount[];
}

export interface ConsentViewProps {
  groups: readonly ConsentGroup[];
  /** How many haven't answered about email; zero hides the ask. */
  waiting: number;
  /**
   * The ask, ready to send: its words, who, what it costs, formatted by the route; and whom it
   * skips and why, a tap away.
   */
  ask: {
    draft: string;
    people: string;
    time: string;
    cost: string;
    button: string;
    audience?: FlowAudience;
  };
  /** She asked them already. */
  asked?: boolean;
  /** Her own domain is ready, so the ask can go. */
  domainReady?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /**
   * Asking them, once an ask can really go: until then it is left out, and nothing about asking is
   * drawn (no card, no cost, no "connect your address first"), so no button leads to "comes next".
   */
  onAsk?: () => void;
  onDomain: () => void;
}

/** Who agreed (C-007): counts by channel and answer, and a polite ask for those who haven't said. */
export function ConsentView(p: ConsentViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.consent.bar')}
      heading={t('app.consent.title')}
      intro={t('app.consent.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      {p.waiting > 0 && p.onAsk ? (
        p.asked ? (
          <StateLine
            tone="done"
            title={t('app.consent.asked.title')}
            body={t('app.consent.asked.body')}
          />
        ) : p.domainReady ? (
          <>
            <ApprovalCard
              title={t('app.consent.ask.title')}
              draft={p.ask.draft}
              full
              people={p.ask.people}
              time={p.ask.time}
              cost={p.ask.cost}
              primaryLabel={p.ask.button}
              onPrimary={p.offline ? undefined : p.onAsk}
            />
            {p.ask.audience ? <Audience a={p.ask.audience} first /> : null}
          </>
        ) : (
          <StateLine
            tone="held"
            icon="clock"
            title={t('app.consent.needDomain.title')}
            body={t('app.consent.needDomain.body')}
            action={{ label: t('app.consent.needDomain.action'), onPress: p.onDomain }}
          />
        )
      ) : null}
      {/* Each channel that is on (release 1: email) as one card of counts. */}
      {p.groups.map((g) => (
        <Card key={g.channel} title={g.channel}>
          <FactRows
            ends
            facts={g.counts.map((c) => ({
              id: c.label,
              label: c.label,
              value: c.count,
              tabular: true,
            }))}
          />
        </Card>
      ))}
    </PageFrame>
  );
}
