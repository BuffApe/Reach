import { useT } from '@buffcore/i18n/react';
import { SearchField } from './SearchField.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** Search, one way everywhere: a phone's pill, typed in, a computer's box, and a way into search. */
export function SearchFieldShowcase() {
  const t = useT();
  return (
    <Board title={t('design.search.name')}>
      <State caption={t('design.state.search.pill')}>
        <SearchField
          label={t('app.people.search')}
          hint={t('app.people.searchHint')}
          value=""
          onChange={noop}
        />
      </State>
      <State caption={t('design.state.search.typed')}>
        <SearchField
          label={t('app.people.search')}
          hint={t('app.people.searchHint')}
          value={t('design.search.typed')}
          onChange={noop}
        />
      </State>
      <State caption={t('design.state.search.box')}>
        <SearchField
          label={t('app.search.label')}
          hint={t('app.search.hint')}
          value=""
          onChange={noop}
          shape="box"
        />
      </State>
      <State caption={t('design.state.search.opens')}>
        <SearchField
          label={t('app.inbox.search')}
          hint={t('app.inbox.searchHint')}
          onPress={noop}
        />
      </State>
    </Board>
  );
}
