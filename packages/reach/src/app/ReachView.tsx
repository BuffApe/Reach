import { useT } from '@buffcore/i18n/react';
import { AppFrame, Page, Text, TopBar } from '@buffcore/ui';

export interface ReachViewProps {
  items: readonly { id: string; title: string }[];
}

/** Props in, UI out. Wire the screen after its prototype is approved. */
export function ReachView({ items }: ReachViewProps) {
  const t = useT();
  return (
    <AppFrame topBar={<TopBar title={t('reach.app.title')} />}>
      <Page>
        {items.length ? (
          items.map(({ id, title }) => <Text key={id}>{title}</Text>)
        ) : (
          <Text>{t('reach.app.empty')}</Text>
        )}
      </Page>
    </AppFrame>
  );
}
