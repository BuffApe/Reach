import type { IconName } from '@buffcore/ui';
import { EmptyState } from '../../../../design/components/EmptyState.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export interface SectionEmptyViewProps {
  /** The section's name, in the bar. */
  title: string;
  icon: IconName;
  /** What will be here, in one calm line. */
  headline: string;
  /** What to expect, in a sentence or two. */
  body: string;
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
}

/** A section that isn't built yet (Inbox, Reaches): it says what will be here and pretends nothing. */
export function SectionEmptyView(p: SectionEmptyViewProps) {
  return (
    <PageFrame top title={p.title} load={p.load} offline={p.offline} onRetry={p.onRetry}>
      <EmptyState icon={p.icon} title={p.headline} body={p.body} />
    </PageFrame>
  );
}
