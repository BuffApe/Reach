import { AdminFrame, type Environment, type IconName, Rail, TopBar } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';
import type { ComponentType, ReactNode } from 'react';
import { rail } from '../../../../prototype/data/console-rail.ts';

/** Where a scene's page is on the rail: one of its items' ids. */
export type RailPlace = 'overview' | 'workspaces' | 'money' | 'sending' | 'accounts' | 'status';

const noop = () => {};

/**
 * BuffCore's frame is one screen tall and its page scrolls inside it, so a scene's full-page picture
 * would stop at the fold. In a scene only, the frame grows with its page instead: no frame option
 * says so (a gap to file), so this reads the frame's own class.
 */
const GROW =
  '[data-console-scene] .ac-admin-frame{height:auto!important;min-height:100dvh}[data-console-scene] .ac-admin-frame main{overflow:visible!important}';

/**
 * The console drawn whole, for the scenes only (CONSOLE-22): BuffCore's bar across the top and its
 * rail at the start, around one of Reach's pages, so a scene is judged on the frame that ships, its
 * density and gutters included. The bar says the product's key, as the console's does today; the
 * rail is the scenes' own reading of it (`prototype/data/console-rail.ts`).
 */
export function InConsole({
  current,
  env = 'production',
  children,
}: {
  current: RailPlace;
  env?: Environment | undefined;
  children: ReactNode;
}) {
  const t = useT();
  const sections = rail.map((s) => ({
    key: s.key,
    ...(s.title ? { title: t(s.title) } : {}),
    ...(s.group ? { group: t(s.group) } : {}),
    items: s.items.map((i) => ({ id: i.id, label: t(i.label), icon: i.icon as IconName })),
  }));
  return (
    <div data-console-scene="">
      <style>{GROW}</style>
      <AdminFrame
        topBar={
          // The product's name is a name, never translated: the bar doesn't mark it so (a gap).
          <div translate="no" style={{ display: 'contents' }}>
            <TopBar product="reach" env={env} railCollapsed={false} onToggleRail={noop} />
          </div>
        }
        rail={
          <Rail sections={sections} current={current} onGo={noop} label={t('admin.rail.label')} />
        }
      >
        {children}
      </AdminFrame>
    </div>
  );
}

/**
 * A console view as a scene draws it: inside the console's frame, at its place on the rail, and in
 * the scene's environment when its props name one (production when they don't).
 */
export function inConsole<P extends object>(View: ComponentType<P>, current: RailPlace) {
  const Framed = (p: P & { env?: Environment }) => (
    <InConsole current={current} env={p.env}>
      <View {...p} />
    </InConsole>
  );
  Framed.displayName = `InConsole(${View.displayName ?? View.name})`;
  return Framed;
}
