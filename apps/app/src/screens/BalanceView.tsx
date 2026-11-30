import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { OwnerLine } from '../../../../design/components/OwnerLine.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { type DrawRow, DrawsCard } from './BalanceRows.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export type { DrawRow } from './BalanceRows.tsx';

/** How the balance is: fine, low (a heads-up), or zero (a clear stop). */
export type BalanceLevel = 'ok' | 'low' | 'zero';

export interface BalanceViewProps {
  /** What is left to spend, formatted with `Intl` by the route. */
  balance: string;
  level?: BalanceLevel;
  /** About how many more emails it pays for, rounded by the route ("about 3,300"); said when low. */
  emailsLeft?: number;
  /** Recent draws and credits, newest first. */
  draws?: readonly DrawRow[];
  /** How many sends to her own address are still free; leave out when none are. */
  freeLeft?: number;
  /** What one email costs ("$0.0001"), formatted by the route. */
  rate: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /** Opens adding money: the one primary action. */
  onAdd?: () => void;
  /** For a role that can't add money, who can: the Owner, with their face, said instead of the button. */
  owner?: FacePerson & { first: string };
  /**
   * The workspace's name, for a reader who isn't its Owner: its balance, not "your" (PEOPLE-09).
   * (Not `workspace`: the shell around the screen takes that name for the rail's head.)
   */
  workspaceName?: string;
}

/** Running low or at zero, said once as a state line: a glyph and its words, never a tinted box. */
function Status(p: BalanceViewProps) {
  const t = useT();
  if (p.level === 'low') {
    return (
      <StateLine
        tone="low"
        title={
          p.emailsLeft === undefined
            ? t('app.balance.low.title')
            : t('app.balance.left', { n: p.emailsLeft })
        }
      />
    );
  }
  if (p.level !== 'zero') return null;
  return (
    <StateLine
      tone="held"
      // Someone who can't add money reads it plainly; the Owner's line under the card says who does.
      title={p.onAdd ? t('app.balance.until') : t('app.balance.zero.title')}
      body={t('app.balance.zero.still')}
    />
  );
}

/**
 * Balance (C-012, HOME-08), in look C: one card with what is left as the large figure, one line for
 * how it stands (running low, or paused at zero), and the price in one line, with the free sends to
 * herself in its foot; then the recent entries as content, and adding money as the one action.
 */
export function BalanceView(p: BalanceViewProps) {
  const t = useT();
  const draws = p.draws ?? [];
  return (
    <PageFrame
      title={t('app.balance')}
      // A Teammate reads the workspace's balance by its name (PEOPLE-09); the Owner reads "Balance".
      heading={
        p.workspaceName ? t('app.balance.title.team', { workspace: p.workspaceName }) : undefined
      }
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        p.onAdd ? (
          <Button size="lg" disabled={p.offline} onPress={p.onAdd}>
            {t('app.balance.add')}
          </Button>
        ) : undefined
      }
    >
      <Card
        foot={
          p.freeLeft ? (
            <Text variant="caption" color="text-muted">
              {t('app.balance.freeLeft', { n: p.freeLeft })}
            </Text>
          ) : undefined
        }
      >
        <Figure tone="strong" size="lg">
          {p.balance}
        </Figure>
        <Status {...p} />
        <Text variant="body-sm" color="text-muted">
          {t('app.balance.price', { rate: p.rate })}
        </Text>
      </Card>
      {p.owner && !p.onAdd ? (
        <OwnerLine owner={p.owner}>
          {t('app.balance.ownerAdds', { first: p.owner.first })}
        </OwnerLine>
      ) : null}
      {draws.length > 0 ? (
        <DrawsCard title={t('app.balance.recent')} draws={draws} rule={t('app.balance.rule')} />
      ) : null}
    </PageFrame>
  );
}
