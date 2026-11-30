import { useT } from '@buffcore/i18n/react';
import { Banner, Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface LimitsViewProps {
  /** The most emails one person gets in a week, now. */
  limit: number;
  /** What each choice is, formatted with `Intl` by the route. */
  options: readonly { id: string; label: string }[];
  /** Who is at the limit now, and so skipped next time ("6 people already got 4 this week"). */
  atLimit: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onLimit?: ((limit: number) => void) | undefined;
  only?: string | undefined;
  failed?: string | undefined;
}

/** How many emails one person gets in a week (C-063): the limit the update card's check uses. */
export function LimitsView(p: LimitsViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.limits.title')}
      intro={t('app.limits.body')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      <Card>
        <ChoiceRows
          label={t('app.limits.label')}
          options={p.options}
          selected={String(p.limit)}
          onSelect={p.onLimit ? (id) => p.onLimit?.(Number(id)) : undefined}
        />
      </Card>
      {p.only ? <Text color="text-muted">{p.only}</Text> : null}
      {p.failed ? <Banner tone="attention" icon="info" title={p.failed} /> : null}
      <Banner tone="info" icon="info" title={p.atLimit}>
        {t('app.limits.help')}
      </Banner>
    </PageFrame>
  );
}
