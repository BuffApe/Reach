import { useT } from '@buffcore/i18n/react';
import { ConversationRow } from './ConversationRow.tsx';
import { FilterBar, type FilterBarProps, type FilterDef, SavedViews } from './FilterBar.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** Every state of the filter bar and saved views, light and dark. */
export function FilterBarShowcase() {
  const t = useT();
  const filters = (tag?: string, topic?: string): FilterDef[] => [
    {
      id: 'tag',
      label: t('design.filter.tag'),
      value: tag,
      options: [
        { id: 'beta', label: t('design.filter.beta') },
        { id: 'paying', label: t('design.filter.paying') },
      ],
    },
    {
      id: 'topic',
      label: t('design.filter.topic'),
      value: topic,
      options: [
        { id: 'updates', label: t('design.filter.updates') },
        { id: 'offers', label: t('design.filter.offers') },
      ],
    },
    {
      id: 'holder',
      label: t('design.filter.holder'),
      options: [
        { id: 'maya', label: t('design.holder.maya') },
        { id: 'sam', label: t('design.holder.sam') },
      ],
    },
  ];
  const common: Omit<FilterBarProps, 'filters'> = {
    onOpen: noop,
    onChange: noop,
    onClear: noop,
    onRetry: noop,
    words: {
      any: t('design.filter.any'),
      clear: t('design.filter.clear'),
      loading: t('design.selectable.loading'),
      loadingBody: t('design.selectable.loadingBody'),
      emptyTitle: t('design.filter.emptyTitle'),
      emptyBody: t('design.filter.emptyBody'),
      errorTitle: t('design.selectable.errorTitle'),
      errorBody: t('design.selectable.errorBody'),
      retry: t('design.selectable.retry'),
    },
  };
  const row = (
    <ConversationRow
      channel="text"
      name={t('design.row.dana')}
      hue={150}
      snippet={t('design.row.danaPreview')}
      time={t('design.row.time1')}
      holder={{ name: t('design.holder.maya'), hue: 32, team: true }}
    />
  );
  // Under an open menu, enough of a list that the menu floats over its own tile's rows.
  const list = (
    <>
      {row}
      <ConversationRow
        channel="text"
        name={t('design.row.leo')}
        hue={260}
        snippet={t('design.row.leoPreview')}
        time={t('design.row.time2')}
        divider
      />
      <ConversationRow
        channel="voicemail"
        name={t('design.row.caller')}
        snippet={t('design.row.callerPreview')}
        time={t('design.row.time3')}
        divider
      />
    </>
  );
  const views = [
    { id: 'beta', label: t('design.filter.viewBeta') },
    { id: 'paying', label: t('design.filter.viewPaying') },
  ];
  const saved = {
    views,
    onSelect: noop,
    allLabel: t('design.filter.all'),
    saveLabel: t('design.filter.save'),
    onSave: noop,
    nameLabel: t('design.filter.nameLabel'),
    confirmLabel: t('design.filter.confirm'),
    onConfirm: noop,
  };
  return (
    <Board title={t('design.filter.name')}>
      <State caption={t('design.state.filterNone')}>
        <FilterBar {...common} filters={filters()}>
          {row}
        </FilterBar>
      </State>
      <State caption={t('design.state.filterTwo')}>
        <FilterBar {...common} filters={filters('beta', 'updates')}>
          {row}
        </FilterBar>
      </State>
      <State caption={t('design.state.filterOpen')}>
        <FilterBar {...common} filters={filters('beta')} openId="tag">
          {list}
        </FilterBar>
      </State>
      <State caption={t('design.state.filterKeep')}>
        <FilterBar
          {...common}
          filters={filters('beta')}
          openId="tag"
          keep={{ label: t('design.filter.keep'), kept: true, onPress: noop }}
        >
          {list}
        </FilterBar>
      </State>
      <State caption={t('design.state.filterEmpty')}>
        <FilterBar {...common} filters={filters('paying', 'offers')} status="empty" />
      </State>
      <State caption={t('design.state.filterLoading')}>
        <FilterBar {...common} filters={filters('beta')} status="loading" />
      </State>
      <State caption={t('design.state.filterError')}>
        <FilterBar {...common} filters={filters('beta')} status="error" />
      </State>
      <State caption={t('design.state.viewSaved')}>
        <SavedViews {...saved} current="beta" />
      </State>
      <State caption={t('design.state.viewChanged')}>
        <SavedViews {...saved} current="beta" canSave changedLabel={t('design.filter.changed')} />
      </State>
      <State caption={t('design.state.viewNew')}>
        <SavedViews {...saved} current={null} canSave />
      </State>
      <State caption={t('design.state.viewNaming')}>
        <SavedViews
          {...saved}
          current={null}
          naming
          name={t('design.filter.sampleName')}
          onName={noop}
        />
      </State>
    </Board>
  );
}
