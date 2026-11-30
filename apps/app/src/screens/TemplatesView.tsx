import { useT } from '@buffcore/i18n/react';
import { Button } from '@buffcore/ui';
import { ListDetail } from '../../../../design/components/ListDetail.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { useSize } from './size.tsx';
import { TemplateList, type TemplateListProps, TemplatesPane } from './TemplateList.tsx';

export type { TemplateGroup, TemplateListProps, TemplateRow } from './TemplateList.tsx';

export interface TemplatesViewProps extends TemplateListProps {
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
}

/**
 * Templates (C-069, `/flows/templates`): one template for every purpose, grouped by what it is
 * for, each with what it sent, when it last went and the flows that use it. Receipts, login codes
 * and resets are here too, each saying her product starts it. "Add a template" is the one primary
 * (SEND-14). On a tablet or a computer it is the desk (SEND-13): the list in its pane, and the open
 * template beside it.
 */
export function TemplatesView(p: TemplatesViewProps) {
  const t = useT();
  const size = useSize();
  if (size !== 'phone') {
    return (
      <ListDetail
        size={size}
        list={<TemplatesPane p={p} load={p.load} offline={p.offline} onRetry={p.onRetry} />}
        hint={t('app.tpl.pick')}
        hintIcon="file-text"
      />
    );
  }
  return (
    <PageFrame
      title={t('app.tpl.title')}
      intro={t('app.tpl.note')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" disabled={p.offline} onPress={p.onNew}>
          {t('app.tpl.add')}
        </Button>
      }
    >
      <TemplateList p={p} />
    </PageFrame>
  );
}
