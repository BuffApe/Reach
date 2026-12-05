/** Who is in a flow (C-068), and who it stopped for and why (C-138): the store mapped onto the view. */
import { FlowPeopleView } from '../apps/app/src/screens/FlowPeopleView.tsx';
import { flowPeopleProps } from './flow-people-props.ts';
import type { Props } from './flow-props.ts';

export function FlowPeopleScreen(props: Props) {
  const p = flowPeopleProps(props);
  return p ? <FlowPeopleView {...p} /> : null;
}
