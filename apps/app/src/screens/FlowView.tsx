import { useT } from '@buffcore/i18n/react';
import { ListDetail, PaneHead } from '../../../../design/components/ListDetail.tsx';
import { RemovedToast } from '../../../../design/components/Recipe.tsx';
import type { FlowAudience } from './FlowAudience.tsx';
import { FlowBody } from './FlowBody.tsx';
import { type FlowListProps, FlowsPane } from './FlowList.tsx';
import type { FlowAddStep, FlowStepRow } from './FlowRecipe.tsx';
import type { FlowStopsProps } from './FlowStops.tsx';
import type { FlowState } from './FlowsView.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { useSize } from './size.tsx';

export type {
  AddKind,
  FlowAddStep,
  FlowStartGroup,
  FlowStartSetting,
  FlowStepRow,
  FlowStepSetting,
  FlowWaitSetting,
} from './FlowRecipe.tsx';
export type { FlowStopsProps } from './FlowStops.tsx';

export interface FlowViewProps {
  name: string;
  state: FlowState;
  managed?: 'welcome' | 'trial-ending' | 'onboarding';
  /** One line under the name: who gets in, what an email costs, and that every send is checked. */
  summary: string;
  /** Where they come from, and when they leave, in plain words. */
  source: string;
  /** Reach is receiving them. Otherwise the flow cannot be turned on. */
  connected: boolean;
  /**
   * What isn't connected, when it isn't her product's events (C-136: Stripe), said with the way to
   * connect it; left out, the line names her product's events.
   */
  notConnected?: { title: string; body: string; action: string };
  exit: string;
  /** "In it now 4 · Finished 14 · Replied 2": opens who, by name. */
  counts: string;
  /** What an email costs, from which balance, and what it has spent so far. */
  cost: string;
  /** What happens to the people in it while it is off. */
  offNote?: string;
  /** Held sends, naming the people ("Held for Priya, Theo and Leo: ..."). */
  hold?: string;
  /** Her product starts it, said in one line. */
  startedBy?: string;
  /** The name of a flow that is on and does the same job, so turning this on would send twice. */
  duplicate?: string;
  /** Who it may go to, how many it reached and skipped, and why. */
  audience: FlowAudience;
  steps: readonly FlowStepRow[];
  /** When it stops for someone before its last step (C-138): they reply, do something, unsubscribe. */
  stops?: FlowStopsProps;
  /** The step whose sheet is open. */
  editing?: string;
  /** The step she just removed, said in a toast with Undo. */
  removed?: string;
  /** The steps were changed by hand. */
  edited?: boolean;
  /**
   * It was on, and she changed it (C-135): it stays off until she turns it on again, which lets it
   * send with the changes, and says so with the way to do it.
   */
  turnOnAgain?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onToggle: () => void;
  onFix?: () => void;
  /** Opens where people come from: People for a list, Stripe, or her product's events. */
  onSource: () => void;
  onPeople: () => void;
  onPlaybook?: () => void;
  /** Opens a step's sheet. */
  onStep: (id: string) => void;
  onCloseStep: () => void;
  onPreview: (id: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
  /** A decide step's pick: end here, or go on (C-138). */
  onChoose?: (id: string, option: string) => void;
  onUndo: () => void;
  onDismissRemoved: () => void;
  onAdd: () => void;
  /** Add a step's sheet (C-144): a wait, a decide, or a step that tells her. */
  add?: FlowAddStep;
  /** On a tablet or a computer, the flows beside it (SEND-13); the open one is marked. */
  list?: FlowListProps;
}

/**
 * One flow (C-068, `/flows/[id]`), in a playbook's frame (SEND-03): what stands in its way, one
 * line of who, cost and checks, the switch, what it did since it went on, the recipe (it only
 * reads while it is on; each step's pencil opens its sheet), and the rest behind one fold row. A
 * removed step is said in a toast with Undo. On a tablet or a computer it is the desk's detail
 * (SEND-13), beside the list of flows.
 */
export function FlowView(p: FlowViewProps) {
  const t = useT();
  const size = useSize();
  const removed = (
    <RemovedToast
      message={p.removed ? t('app.flows.removed', { step: p.removed }) : undefined}
      undo={t('app.flows.undo')}
      onUndo={p.onUndo}
      onDismiss={p.onDismissRemoved}
    />
  );
  if (size !== 'phone' && p.list) {
    return (
      <>
        <ListDetail
          size={size}
          list={<FlowsPane p={p.list} />}
          detail={
            <PaneBody
              padded
              head={<PaneHead title={p.name} detail />}
              title={p.name}
              load={p.load}
              offline={p.offline}
              onRetry={p.onRetry}
            >
              <FlowBody p={p} desk />
            </PaneBody>
          }
          hint=""
        />
        {removed}
      </>
    );
  }
  return (
    <PageFrame
      title={p.name}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      overlay={removed}
    >
      <FlowBody p={p} />
    </PageFrame>
  );
}
