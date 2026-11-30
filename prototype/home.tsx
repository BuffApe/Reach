/**
 * reach's prototype as one app: the real first-run screens, the five sections and their tasks over
 * the store in `store.ts`, with the states and journeys panel outside them (PROTOTYPE.md,
 * PROCESS.md stage 4). Where each screen lives is `nav.ts` (plan/structure.md).
 * Development only: `apps/app/src/app/prototype.tsx` loads this file behind __DEV__.
 */
import {
  type PrototypeControls,
  PrototypeHomeRoute,
  type PrototypeLook,
} from '@buffcore/app-shell/prototype';
import en from '../apps/app/src/i18n/en.ts';
import es from '../apps/app/src/i18n/es.json' with { type: 'json' };
import { AppShell } from '../apps/app/src/screens/AppShell.tsx';
import { SizeRoot, useSize } from '../apps/app/src/screens/size.tsx';
import product from '../buffcore.config.ts';
import { levelOf } from './balance-store.ts';
import { railOf } from './inbox-rows.ts';
import { journeys } from './journeys.ts';
import { FULL_ON_PHONE, placeOf, TOP } from './nav.ts';
import { useCommon } from './screen-common.ts';
import { BehindScreen, SectionScreen, TaskScreen } from './section-screens.tsx';
import { START, seed, states } from './seeds.ts';
import { StartScreen } from './start-screens.tsx';
import { type Action, type Page, reduce } from './store.ts';
import { shellWorkspace } from './workspaces-props.ts';

/** The app's strings, for its screens and the panel. */
const CATALOGS = [{ en, es }];

/**
 * Until BuffCore 0.8.32, the studio's preview drops a ready message listing more than 32 journeys, so it
 * never shows the app (Reach friction 99). Inside the studio the panel offers the first 32; the app's own
 * tab at /prototype and the snapshots keep every journey. Remove this once 0.8.32 is installed.
 */
const STUDIO_JOURNEYS = 32;

/**
 * The app's screen for a page: the start flow alone; a section inside the shell; a task over its
 * section (a sheet on a tablet or computer, full screen with no tab bar on a phone).
 */
function Screens({
  page,
  controls,
  dispatch,
}: {
  page: Page;
  controls: PrototypeControls;
  dispatch: (action: Action) => void;
}) {
  const c = useCommon(page, dispatch);
  const size = useSize();
  const place = placeOf(page.screen);
  const props = { page, dispatch, c };
  if (place.kind === 'start') return <StartScreen {...props} />;
  if (place.kind === 'task' && size === 'phone') return <TaskScreen {...props} />;
  if (size === 'phone' && FULL_ON_PHONE.has(page.screen)) {
    return <SectionScreen {...props} controls={controls} />;
  }
  return (
    <AppShell
      current={place.section}
      balance={c.money(page.balance)}
      balanceLevel={levelOf(page.balance)}
      workspace={shellWorkspace(page, c)}
      onSelect={(section) => c.go(TOP[section])()}
      views={place.section === 'inbox' ? railOf(page.inbox, c, dispatch) : undefined}
    >
      {place.kind === 'task' ? (
        <>
          <BehindScreen {...props} />
          <TaskScreen {...props} />
        </>
      ) : (
        <SectionScreen {...props} controls={controls} />
      )}
    </AppShell>
  );
}

/** The prototype's entry: the app, its look from the URL, and its states and journeys panel. */
export function PrototypeApp({
  look,
  embedded,
}: {
  look?: Partial<PrototypeLook>;
  embedded?: boolean;
}) {
  return (
    <PrototypeHomeRoute
      product={product.name}
      locales={product.locales}
      catalogs={CATALOGS}
      states={states}
      journeys={embedded ? journeys.slice(0, STUDIO_JOURNEYS) : journeys}
      start={START}
      seed={seed}
      reduce={reduce}
      // The app follows the room it has beside the panel, not the window's width (SYS-14).
      render={(page, controls, dispatch) => (
        <SizeRoot>
          <Screens page={page} controls={controls} dispatch={dispatch} />
        </SizeRoot>
      )}
      look={look}
      embedded={embedded}
    />
  );
}
