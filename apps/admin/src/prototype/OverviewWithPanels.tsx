import { Panel } from '@buffcore/admin-shell';
import { OverviewView, type OverviewViewProps } from '@buffcore/admin-shell/prototype';
import { useT } from '@buffcore/i18n/react';
import { ProvidersView, type ProvidersViewProps } from '../ProvidersView.tsx';

export type OverviewWithPanelsProps = Omit<OverviewViewProps, 'panels'> & {
  providers: ProvidersViewProps;
};

/**
 * BuffCore's Overview with Reach's panels in it, for the scenes only (C-131): the console adds them
 * through `createAdmin({ overview: [{ key, title, Panel }] })`, which titles each one.
 */
export function OverviewWithPanels({ providers, ...overview }: OverviewWithPanelsProps) {
  const t = useT();
  return (
    <OverviewView
      {...overview}
      panels={
        <Panel title={t('admin.reach.providers.title')}>
          <ProvidersView {...providers} />
        </Panel>
      }
    />
  );
}
