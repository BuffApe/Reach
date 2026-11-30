/** The updates sent once (C-036): the store mapped onto the view (`once-props.ts`). */
import { OnceView } from '../apps/app/src/screens/OnceView.tsx';
import { onceProps } from './once-props.ts';
import { listOf } from './playbooks-screens.tsx';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

export { isOnce, onceNow } from './once-props.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

export function OnceScreen({ page, dispatch, c }: Props) {
  const props = onceProps(page, dispatch, c, listOf(page, dispatch, c));
  return props ? <OnceView {...props} /> : null;
}
