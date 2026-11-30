import { useT } from '@buffcore/i18n/react';
import { ConversationRow, useFaceLane } from './ConversationRow.tsx';
import {
  type SelectableItem,
  SelectableList,
  type SelectableListProps,
  SelectionBar,
  selectionBarOf,
} from './SelectableList.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** Every state of the selectable list, light and dark: on a phone, on a computer, and its own states. */
export function SelectableListShowcase() {
  const t = useT();
  const lane = useFaceLane('desk');
  const rows = [
    ['dana', 'danaPreview', 'time1', 'text', 'maya'],
    ['leo', 'leoPreview', 'time2', 'email', 'sam'],
    ['caller', 'callerPreview', 'time3', 'voicemail', 'nobody'],
  ] as const;
  const hues = { maya: 32, sam: 205 } as const;
  const items: SelectableItem[] = rows.map(([who, preview, time, channel, holder]) => ({
    id: who,
    label: t(`design.row.${who}`),
    content: (check: boolean) => (
      <ConversationRow
        channel={channel === 'email' ? undefined : channel}
        name={t(`design.row.${who}`)}
        snippet={t(`design.row.${preview}`)}
        time={t(`design.row.${time}`)}
        holder={
          holder === 'nobody'
            ? undefined
            : { name: t(`design.holder.${holder}`), hue: hues[holder], team: true }
        }
        divider={who !== 'dana'}
        faceHidden={check}
      />
    ),
  }));
  const common: SelectableListProps = {
    items,
    selected: [],
    onSelect: noop,
    actions: [
      { id: 'archive', label: t('design.selectable.archive') },
      { id: 'done', label: t('design.selectable.done') },
    ],
    onAction: noop,
    countLabel: (count) => t('design.selectable.count', { count }),
    selectAllLabel: t('design.selectable.selectAll'),
    clearLabel: t('design.selectable.clear'),
    words: {
      loading: t('design.selectable.loading'),
      loadingBody: t('design.selectable.loadingBody'),
      emptyTitle: t('design.selectable.emptyTitle'),
      emptyBody: t('design.selectable.emptyBody'),
      errorTitle: t('design.selectable.errorTitle'),
      errorBody: t('design.selectable.errorBody'),
      retry: t('design.selectable.retry'),
    },
    onRetry: noop,
  };
  // On a phone the bar docks in the screen's action bar, under the list and in thumb reach.
  const phone: SelectableListProps = { ...common, barAt: 'docked', selected: ['dana', 'leo'] };
  // On a computer the face is the checkbox: faces at rest, every box once one is chosen (SYS-12).
  const desk: SelectableListProps = { ...common, checks: 'face', faceLane: lane };
  return (
    <Board title={t('design.selectable.name')}>
      <State caption={t('design.state.selPhone')}>
        <SelectableList {...common} />
      </State>
      <State caption={t('design.state.selPhoneSome')}>
        <SelectableList {...phone} />
        <SelectionBar {...selectionBarOf(phone)} />
      </State>
      <State caption={t('design.state.selComputer')}>
        <SelectableList {...desk} />
      </State>
      <State caption={t('design.state.selComputerSome')}>
        <SelectableList {...desk} selected={['leo']} />
      </State>
      <State caption={t('design.state.selAll')}>
        <SelectableList {...desk} selected={['dana', 'leo', 'caller']} />
      </State>
      <State caption={t('design.state.selLoading')}>
        <SelectableList {...common} status="loading" />
      </State>
      <State caption={t('design.state.selEmpty')}>
        <SelectableList {...common} status="empty" />
      </State>
      <State caption={t('design.state.selError')}>
        <SelectableList {...common} status="error" />
      </State>
    </Board>
  );
}
