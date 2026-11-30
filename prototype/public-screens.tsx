/** What a business's own people see, outside the app (C-064): the store's page mapped onto the views. */
import { ConfirmedView } from '../apps/app/src/screens/ConfirmedView.tsx';
import { PreferencesView } from '../apps/app/src/screens/PreferencesView.tsx';
import { workspace } from './data/maya.ts';
import { LINK_DAYS, visitor } from './data/topics.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { topicsNow } from './topics-now.ts';
import { topicAbout, topicLabel } from './topics-screens.tsx';

type Props = { page: Page; dispatch: Dispatch; c: Common };

export function PublicScreen({ page, dispatch, c }: Props) {
  const topics = topicsNow(page).map((x) => ({
    id: x.id,
    label: topicLabel(x, c),
    about: topicAbout(x, c),
    on: !page.topics.off.includes(x.id),
  }));
  if (page.screen === 'public-confirmed') {
    return (
      <ConfirmedView
        business={workspace.name}
        topics={topics.filter((x) => x.on).map((x) => x.label)}
        onChoose={() => dispatch({ type: 'topics-public' })}
      />
    );
  }
  return (
    <PreferencesView
      business={workspace.name}
      email={visitor.email}
      topics={topics}
      status={page.topics.status}
      days={c.fmt(LINK_DAYS)}
      onToggle={(id) => dispatch({ type: 'topics-toggle', id })}
      onSave={() => dispatch({ type: 'topics-public-save' })}
      onAll={() => dispatch({ type: 'topics-public-all' })}
      onUndo={() => dispatch({ type: 'topics-public-undo' })}
    />
  );
}
