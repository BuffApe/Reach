import { useT } from '@buffcore/i18n/react';
import { DESK, type DeskSample } from './DeskData.showcase.ts';
import { ViewsSample } from './DeskKit.showcase.tsx';
import { Board, navItems, noop, Stage, State } from './ShowcaseKit.showcase.tsx';
import { SideRail } from './SideRail.tsx';

/** The views column on a computer, the five sections on it, and the compact rail on a tablet. */
export function SideRailShowcase({ sample = DESK }: { sample?: DeskSample }) {
  const t = useT();
  const sections = [{ key: 'sections', items: navItems(t) }];
  return (
    <Board title={t('design.sideRail.name')}>
      <State caption={t('design.state.rail.views')}>
        <Stage height={860}>
          <ViewsSample sample={sample} />
        </Stage>
      </State>
      <State caption={t('design.state.rail.both')}>
        <Stage height={1040}>
          <ViewsSample sample={sample} sections />
        </Stage>
      </State>
      <State caption={t('design.state.rail.one')}>
        <Stage height={480}>
          <SideRail
            business={sample.business}
            groups={sections}
            current="inbox"
            onSelect={noop}
            balanceLabel={t('design.balance.label')}
            balance={t('design.balance.ok')}
          />
        </Stage>
      </State>
      <State caption={t('design.state.tablet')}>
        <Stage height={480}>
          <SideRail
            business={sample.business}
            groups={sections}
            current="people"
            width="compact"
            onSelect={noop}
          />
        </Stage>
      </State>
    </Board>
  );
}
