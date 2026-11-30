import { useLocale, useT } from '@buffcore/i18n/react';
import { type MenuItem, MenuRows } from './MenuRows.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** More's rows: an amount at the end, a done status, a quiet one, at a phone's size and a desk's. */
export function MenuRowsShowcase() {
  const t = useT();
  const { locale } = useLocale();
  const amount = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(1.94);
  const items: MenuItem[] = [
    {
      id: 'balance',
      icon: 'credit-card',
      label: t('app.more.balance'),
      help: t('app.more.balanceHelp'),
      value: amount,
      onPress: noop,
    },
    {
      id: 'address',
      icon: 'shield-check',
      label: t('app.more.address'),
      help: t('app.more.addressHelp'),
      status: { word: t('app.more.address.ready'), done: true },
      onPress: noop,
    },
    {
      id: 'postal',
      icon: 'map',
      label: t('app.more.postal'),
      help: t('app.more.postalHelp'),
      status: { word: t('app.postal.state.none') },
      onPress: noop,
    },
    {
      id: 'knows',
      icon: 'book-open',
      label: t('app.more.knows'),
      help: t('app.more.knowsHelp'),
      onPress: noop,
    },
  ];
  return (
    <Board title={t('design.menuRows.name')}>
      <State caption={t('design.state.menu.phone')}>
        <MenuRows title={t('app.more.group.workspace')} items={items} />
      </State>
      <State caption={t('design.state.menu.desk')}>
        <MenuRows title={t('app.more.group.workspace')} items={items} desk />
      </State>
      <State caption={t('design.state.menu.bare')}>
        <MenuRows items={items.slice(2)} />
      </State>
    </Board>
  );
}
