import { useT } from '@buffcore/i18n/react';
import { ListDetail } from '../../../../design/components/ListDetail.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PlaybookList, type PlaybookListProps, PlaybooksPane } from './PlaybookList.tsx';
import { useSize } from './size.tsx';

export type { PlaybookListProps, PlaybookRow } from './PlaybookList.tsx';

export interface PlaybooksViewProps extends PlaybookListProps {
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
}

/**
 * Playbooks (C-033, `/flows/playbooks`, in Reaches): what is running, what is ready to turn on and
 * what comes later, each a row with what it does in one line; then a playbook another founder
 * shared, or one said in a sentence. A row opens the playbook, which shows its recipe before
 * anything is turned on. On a tablet or a computer it is the desk: the list in its pane, and the
 * open playbook beside it.
 */
export function PlaybooksView(p: PlaybooksViewProps) {
  const t = useT();
  const size = useSize();
  if (size !== 'phone') {
    return (
      <ListDetail
        size={size}
        list={<PlaybooksPane p={p} load={p.load} offline={p.offline} onRetry={p.onRetry} />}
        hint={t('app.playbooks.pick')}
        hintIcon="list-checks"
      />
    );
  }
  return (
    <PageFrame
      title={t('app.playbooks.title')}
      intro={t('app.playbooks.intro')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      <PlaybookList p={p} />
    </PageFrame>
  );
}
