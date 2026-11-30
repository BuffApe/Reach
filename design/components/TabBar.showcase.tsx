import { useT } from '@buffcore/i18n/react';
import { Board, navItems, noop, State } from './ShowcaseKit.showcase.tsx';
import { TabBar } from './TabBar.tsx';

export function TabBarShowcase() {
  const t = useT();
  const items = navItems(t);
  return (
    <Board title={t('design.tabBar.name')}>
      <State caption={t('design.state.inHome')}>
        <TabBar items={items} current="home" onSelect={noop} />
      </State>
      <State caption={t('design.state.inInbox')}>
        <TabBar items={items} current="inbox" onSelect={noop} />
      </State>
      <State caption={t('design.state.inMore')}>
        <TabBar items={items} current="more" onSelect={noop} />
      </State>
    </Board>
  );
}
