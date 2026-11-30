/** Her waitlist page as a visitor sees it (C-035): the store mapped onto the view. */
import { WaitlistPageView } from '../apps/app/src/screens/WaitlistPageView.tsx';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';
import { waitlistPageProps } from './waitlist-page-props.ts';

export { pageStateOf } from './waitlist-page-props.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

export function WaitlistPageScreen({ page, dispatch, c }: Props) {
  return <WaitlistPageView {...waitlistPageProps(page, dispatch, c)} />;
}
