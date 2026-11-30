import { DataList, Page } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';

export interface ReachViewProps {
  items: readonly { id: string; title: string }[];
}

/** Props in, UI out. Wire the screen after its prototype is approved. */
export function ReachView({ items }: ReachViewProps) {
  const t = useT();
  return (
    <Page title={t('reach.admin.title')} audit>
      <DataList
        label={t('reach.admin.title')}
        cols={[{ k: t('reach.admin.column'), w: 'minmax(0,1fr)' }]}
        rows={items.map(({ id, title }) => ({ id, cells: [{ v: title }] }))}
        empty={t('reach.admin.empty')}
      />
    </Page>
  );
}
