/**
 * The Inbox (C-020 to C-116): the store's page mapped onto its views (`inbox-props.ts`), at the
 * width it is shown. The computer's column of views comes from `railOf`, which `home.tsx` hands
 * to the shell.
 */
import { InboxScreenView } from '../apps/app/src/screens/shell-inbox-views.tsx';
import { useSize } from '../apps/app/src/screens/size.tsx';
import { mayAsOf, signerOf } from './inbox-page.ts';
import { inboxPropsOf } from './inbox-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { withPanel } from './thread-person-now.ts';

export function InboxScreen({ page, dispatch, c }: { page: Page; dispatch: Dispatch; c: Common }) {
  const size = useSize();
  return (
    <InboxScreenView
      {...withPanel(
        inboxPropsOf(page.inbox, page.screen, size, signerOf(page), c, dispatch, mayAsOf(page)),
        page,
        c,
        dispatch,
      )}
    />
  );
}
