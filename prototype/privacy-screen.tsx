/** Privacy (C-042, More › Settings): the store's page mapped onto its three views. */
import { PrivacyFindView } from '../apps/app/src/screens/PrivacyFindView.tsx';
import { PrivacyPersonView } from '../apps/app/src/screens/PrivacyPersonView.tsx';
import { PrivacyView } from '../apps/app/src/screens/PrivacyView.tsx';
import { findProps, personProps, privacyProps } from './privacy-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

export function PrivacyScreen({ page, dispatch, c }: Props) {
  return <PrivacyView {...privacyProps(page, c, dispatch)} />;
}

export function PrivacyFindScreen({ page, dispatch, c }: Props) {
  return <PrivacyFindView {...findProps(page, c, dispatch)} />;
}

/** The person open; once they are forgotten there is nobody to show, so Privacy shows instead. */
export function PrivacyPersonScreen({ page, dispatch, c }: Props) {
  const props = personProps(page, c, dispatch);
  return props ? (
    <PrivacyPersonView {...props} />
  ) : (
    <PrivacyView {...privacyProps(page, c, dispatch)} />
  );
}
