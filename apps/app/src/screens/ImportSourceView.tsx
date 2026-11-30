import { useT } from '@buffcore/i18n/react';
import { ChoiceNav } from '../../../../design/components/ChoiceNav.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

/** The three ways to bring people in. */
export type Source = 'spreadsheet' | 'stripe' | 'events';

export interface ImportSourceViewProps {
  load?: Load;
  offline?: boolean;
  /** Close the task, back to People. */
  onClose: () => void;
  onRetry?: () => void;
  onSource: (source: Source) => void;
  /** Her Stripe account's name, once it is connected (C-110): the choice says so. */
  stripe?: string;
}

/** Bring in your people (C-008, C-009, C-010): a spreadsheet, Stripe, or your product's events. */
export function ImportSourceView(p: ImportSourceViewProps) {
  const t = useT();
  return (
    <PageFrame
      title={t('app.import.bar')}
      heading={t('app.import.title')}
      intro={t('app.import.body')}
      onClose={p.onClose}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      <ChoiceNav
        label={t('app.import.title')}
        options={[
          {
            id: 'spreadsheet',
            label: t('app.import.spreadsheet'),
            sub: t('app.import.spreadsheetSub'),
            icon: 'file-text',
          },
          {
            id: 'stripe',
            label: t('app.import.stripe'),
            sub: p.stripe
              ? t('app.import.stripeOn', { account: p.stripe })
              : t('app.import.stripeSub'),
            icon: 'credit-card',
          },
          {
            id: 'events',
            label: t('app.import.events'),
            sub: t('app.import.eventsSub'),
            icon: 'sprout',
          },
        ]}
        onSelect={(id) => p.onSource(id as Source)}
      />
    </PageFrame>
  );
}
