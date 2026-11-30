/** The AI's screens in More: the store's page mapped onto the views (C-075, C-032). */
import { AiDialView } from '../apps/app/src/screens/AiDialView.tsx';
import { AiRecordView } from '../apps/app/src/screens/AiRecordView.tsx';
import { dialPropsOf } from './ai-dial-props.ts';
import { recordPropsOf } from './ai-record-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** The AI: what it did this week, and its dial for each kind of mail. */
export function AiDialScreen({ page, dispatch, c }: Props) {
  return <AiDialView {...dialPropsOf(page, c, dispatch)} />;
}

/** What the AI did: its switch, the week, and every sort and draft. */
export function AiRecordScreen({ page, dispatch, c }: Props) {
  return <AiRecordView {...recordPropsOf(page, c, dispatch)} />;
}
