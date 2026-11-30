/** What Reach knows, one item and adding a fact: the store's page mapped onto the views (C-030). */
import { KnowsFactView } from '../apps/app/src/screens/KnowsFactView.tsx';
import { KnowsItemView } from '../apps/app/src/screens/KnowsItemView.tsx';
import { type KnowsRow, KnowsView } from '../apps/app/src/screens/KnowsView.tsx';
import { type Item, lastDraft } from './data/knows.ts';
import { workspace } from './data/maya.ts';
import { itemsOf, usedLast } from './knows-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** Its own words for it, or its kind ("Tone") when it has none. */
const labelOf = (x: Item, c: Common) => x.title || c.t(`app.knows.kind.${x.kind}`);

/** Where it came from, with the date through `Intl`: "From lumennotes.example, Nov 14, 2026". */
function sourceOf(x: Item, c: Common): string {
  const date = new Intl.DateTimeFormat(c.locale, {
    dateStyle: 'medium',
    timeZone: workspace.timeZone,
  }).format(new Date(x.at));
  return c.t(`app.knows.from.${x.source}`, { what: x.detail, date });
}

const rowOf = (x: Item, c: Common): KnowsRow => ({
  id: x.id,
  label: labelOf(x, c),
  text: x.text,
  source: sourceOf(x, c),
  from: x.source,
});

export function KnowsScreen({ page, dispatch, c }: Props) {
  const items = itemsOf(page.knows, page.profile);
  const erased = page.knows.undo;
  const gone = erased === null ? undefined : itemsOf({ ...page.knows, gone: [] }, page.profile);
  const goneItem = gone?.find((x) => x.id === erased);
  return (
    <KnowsView
      rows={items.map((x) => rowOf(x, c))}
      used={usedLast(items).map((x) => rowOf(x, c))}
      usedFor={lastDraft.who}
      erased={goneItem ? { id: goneItem.id, label: labelOf(goneItem, c) } : undefined}
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      onOpen={(id) => dispatch({ type: 'knows-open', id })}
      onAddFact={() => dispatch({ type: 'knows-fact-open' })}
      onAddDocument={() => dispatch({ type: 'knows-document' })}
      onUndo={() => dispatch({ type: 'knows-undo' })}
      onDismiss={() => dispatch({ type: 'knows-dismiss' })}
    />
  );
}

export function KnowsItemScreen({ page, dispatch, c }: Props) {
  const items = itemsOf(page.knows, page.profile);
  const x = items.find((i) => i.id === page.knows.selected);
  if (!x) return null;
  return (
    <KnowsItemView
      label={labelOf(x, c)}
      text={x.text}
      source={sourceOf(x, c)}
      from={x.source}
      used={usedLast(items).some((u) => u.id === x.id)}
      draft={page.knows.draft ?? undefined}
      load={c.load}
      offline={c.offline}
      onBack={c.go('knows')}
      onRetry={c.onRetry}
      onEdit={() => dispatch({ type: 'knows-edit' })}
      onDraft={(text) => dispatch({ type: 'knows-draft', text })}
      onSave={() => dispatch({ type: 'knows-save' })}
      onCancel={() => dispatch({ type: 'knows-cancel' })}
      onErase={() => dispatch({ type: 'knows-erase' })}
    />
  );
}

export function KnowsFactScreen({ page, dispatch, c }: Props) {
  return (
    <KnowsFactView
      fact={page.knows.fact}
      load={c.load}
      offline={c.offline}
      onBack={c.go('knows')}
      onRetry={c.onRetry}
      onFact={(text) => dispatch({ type: 'knows-fact', text })}
      onSave={() => dispatch({ type: 'knows-fact-save' })}
    />
  );
}
