/**
 * The person beside an open thread in the working prototype (C-145), from her list as it is now: what
 * their own page reads (their record, `personGrid`, `recentFor` with her product's sends), so the
 * panel and their page say the same after a journey changes what they agreed to.
 */
import type { ThreadPerson } from '../apps/app/src/screens/inbox-types.ts';
import type { InboxScreenProps } from '../apps/app/src/screens/shell-inbox-views.tsx';
import { agreedFrom } from './consent-grid.ts';
import { fromProduct } from './inbox-model.ts';
import { peopleNow } from './people-now.ts';
import { personGrid } from './person-grid.ts';
import { recentFor } from './person-recent.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { productRowsFor } from './send-one-now.ts';
import type { Page } from './store.ts';

/** What About's Email, Recent and Agreed to say for someone in her list; nothing for a bare address. */
export function panelNow(
  page: Page,
  c: Common,
  dispatch: Dispatch,
  name: string,
  open?: string | null,
): Partial<ThreadPerson> {
  const person = peopleNow(page.people).find((x) => x.name === name);
  if (!person) return {};
  const talks = page.inbox.convs.filter((x) => x.with === name && !fromProduct(x)).length;
  const { recent } = recentFor(name, c.t, c.locale, productRowsFor(page, c, name), page.inbox.now);
  const sent = (id: string) => page.inbox.convs.some((x) => x.id === id && fromProduct(x));
  return {
    consent: c.t(`app.thread.person.consent.${person.consent.email.state}`),
    recent: recent
      ? {
          rows: recent.rows.map((r) => (r.id === open ? { ...r, open: true } : r)),
          more:
            talks > recent.rows.length
              ? c.t('app.thread.person.seeAll', { n: c.fmt(talks) })
              : undefined,
          // A send her product made opens where sent mail is read, as their page opens it.
          onOpen: (id) => {
            if (sent(id)) dispatch({ type: 'inbox-view', view: 'sent' });
            dispatch({ type: 'inbox-open', id });
          },
          onMore: () => dispatch({ type: 'people-open', id: person.id }),
        }
      : undefined,
    agreed: agreedFrom(
      personGrid(person, page, c).rows,
      person.consent.email.state === 'stopped',
      c.t('app.consent.stopped'),
    ),
  };
}

/** The Inbox's props, the open thread's person said from her list as it is now. */
export function withPanel(
  props: InboxScreenProps,
  page: Page,
  c: Common,
  dispatch: Dispatch,
): InboxScreenProps {
  const thread = props.thread;
  if (!thread) return props;
  const now = panelNow(page, c, dispatch, thread.person.name, page.inbox.open);
  return { ...props, thread: { ...thread, person: { ...thread.person, ...now } } };
}
