/**
 * More's own screens: More, Your business, Settings and the workspaces (C-126), and her address as
 * Home and More say it.
 */
import { type PrototypeControls, SettingsView } from '@buffcore/app-shell/prototype';
import type { Option } from '@buffcore/ui';
import { BusinessView } from '../apps/app/src/screens/BusinessView.tsx';
import { MoreView } from '../apps/app/src/screens/MoreView.tsx';
import { WorkspacesView } from '../apps/app/src/screens/WorkspacesView.tsx';
import product from '../buffcore.config.ts';
import { maya, siteProfile } from './data/maya.ts';
import { fromServer } from './domain-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { moreWorkspace, workspaceItems } from './workspaces-props.ts';
import type { WorkspaceId } from './workspaces-store.ts';

interface Props {
  page: Page;
  dispatch: Dispatch;
  c: Common;
}

/** The product's languages, as Settings lists them: each in its own words. */
function languages(): Option[] {
  return product.locales.map((code) => {
    let label = code;
    try {
      const name = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code;
      label = name.charAt(0).toLocaleUpperCase(code) + name.slice(1);
    } catch {}
    return { id: code, label };
  });
}

/**
 * Her own address, as home and More say it: connected, skipped for now, or not yet; or, on a
 * server that sends only from its own address, from the server's address (C-144).
 */
export function homeDomain(page: Page): 'none' | 'ready' | 'skipped' | 'server' {
  if (fromServer(page.domain)) return 'server';
  const s = page.domain.status;
  return s === 'ready' || s === 'skipped' ? s : 'none';
}

/** More: the workspace open (when there is another), Balance, Your address, Your business and Settings. */
export function MoreScreen({ page, c }: Props) {
  return (
    <MoreView
      switcher={moreWorkspace(page, c)}
      balance={c.money(page.balance)}
      address={homeDomain(page)}
      business={page.profile?.businessName ?? siteProfile.businessName}
      load={c.load}
      offline={c.offline}
      onRetry={c.onRetry}
      onBalance={c.go('balance')}
      onLines={c.go('lines')}
      onKnows={c.go('knows')}
      onAi={c.go('ai')}
      onTeam={c.go('team')}
      onLook={c.go('look')}
      onPostal={c.go('postal')}
      postalSaved={page.topics.addressSaved}
      onAddress={c.go('domain')}
      onBusiness={c.go('business')}
      onAlerts={c.go('alerts')}
      onPrivacy={c.go('privacy')}
      onSettings={c.go('settings')}
    />
  );
}

/** Your business: what Reach read, and reading the website again. */
export function BusinessScreen({ page, dispatch, c }: Props) {
  const p = page.profile ?? { ...siteProfile, source: 'website' as const };
  return (
    <BusinessView
      name={p.businessName}
      line={p.line}
      tone={p.tone}
      questions={p.questions}
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      onReread={() => dispatch({ type: 'reread' })}
    />
  );
}

/** Settings: her language and display, her email, and signing out. */
export function SettingsScreen({
  page,
  dispatch,
  c,
  controls,
}: Props & { controls: PrototypeControls }) {
  return (
    <SettingsView
      languages={languages()}
      locale={controls.look.locale}
      onLocale={(next) => controls.setLook({ locale: next })}
      mode={controls.look.mode}
      onMode={(mode) => controls.setLook({ mode })}
      email={page.email || maya.email}
      onSignOut={() => dispatch({ type: 'signed-out' })}
      onBack={c.go('more')}
    />
  );
}

/** The workspaces he belongs to: the one he picks opens on its Home, and stays open on this phone. */
export function WorkspacesScreen({ page, dispatch, c }: Props) {
  return (
    <WorkspacesView
      workspaces={workspaceItems(page, c)}
      load={c.load}
      offline={c.offline}
      onRetry={c.onRetry}
      onBack={c.go('more')}
      onOpen={(id) => dispatch({ type: 'workspaces-open', id: id as WorkspaceId })}
    />
  );
}
