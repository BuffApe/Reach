/** Alerts (C-024, More › Settings): the store's page mapped onto the view. */
import { AlertsView } from '../apps/app/src/screens/AlertsView.tsx';
import { alertKinds, MILESTONE } from './data/alerts.ts';
import { domain as sample } from './data/people.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** Her own address, as "mail to my own address" names it. */
export const ownAddress = (page: Page) => `maya@${page.domain.name.trim() || sample.name}`;

export function AlertsScreen({ page, dispatch, c }: Props) {
  const a = page.alerts;
  return (
    <AlertsView
      kinds={alertKinds.map((k) => ({ id: k.id, on: !a.off.includes(k.id) }))}
      none={a.none}
      phone={a.phone}
      quiet={a.quiet}
      address={ownAddress(page)}
      milestone={c.fmt(MILESTONE)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      onKind={(kind, on) => dispatch({ type: 'alerts-kind', kind, on })}
      onAll={(on) => dispatch({ type: 'alerts-all', on })}
      onQuiet={(on) => dispatch({ type: 'alerts-quiet', on })}
      onQuietFrom={(time) => dispatch({ type: 'alerts-quiet-from', time })}
      onQuietTo={(time) => dispatch({ type: 'alerts-quiet-to', time })}
      onAllow={() => dispatch({ type: 'alerts-phone', phone: 'allowed' })}
    />
  );
}
