import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ListDetail, PaneHead } from '../../../../design/components/ListDetail.tsx';
import {
  type RecipeStep,
  RemovedToast,
  type SentenceBoxProps,
} from '../../../../design/components/Recipe.tsx';
import type { FlowStopsProps } from './FlowStops.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { PlaybookBody } from './PlaybookBody.tsx';
import type { PlaybookNumbers } from './PlaybookFold.tsx';
import { type PlaybookListProps, PlaybooksPane } from './PlaybookList.tsx';
import type {
  PlaybookEvent,
  PlaybookLink,
  PlaybookNeed,
  PlaybookShared,
  PlaybookTriggers,
} from './PlaybookNotes.tsx';
import type { PlaybookSeriesProps } from './PlaybookSeries.tsx';
import type { PlaybookStarterProps } from './PlaybookStarter.tsx';
import type { PlaybookWhen } from './PlaybookWhen.tsx';
import { useSize } from './size.tsx';
import type { WaitlistPartsProps } from './WaitlistParts.tsx';

export type { PlaybookNumbers } from './PlaybookFold.tsx';
export type {
  PlaybookEvent,
  PlaybookLink,
  PlaybookNeed,
  PlaybookShared,
  PlaybookTriggers,
} from './PlaybookNotes.tsx';
export type { PlaybookWhen } from './PlaybookWhen.tsx';

/**
 * Where a playbook stands: ready to turn on, on, turned off, missing something, a starter that is
 * always on (it never sends by itself, so it has no switch), or after the first release.
 */
export type PlaybookStatus = 'ready' | 'on' | 'off' | 'cannot' | 'starter' | 'later';

export interface PlaybookViewProps {
  name: string;
  /** What it does, in one line. */
  line: string;
  /** How it asks, when it can ask two ways (Beta feedback: everyone now, or each one who joins). */
  when?: PlaybookWhen;
  status: PlaybookStatus;
  steps: readonly RecipeStep[];
  /** Who it reaches, the cost and the checks, in one line under its name. */
  summary?: string;
  /** Who it reaches, and who never. */
  who: string;
  /** Where its words came from, and the layout and signature they go out in. */
  words: string;
  /** What a message costs, from which balance. */
  cost: string;
  /** Every send goes through the gate's checks, as any flow's does. */
  gate: string;
  /** Just turned on: what happens next, under the switch. */
  next?: string;
  /** What is missing before it can turn on. */
  need?: PlaybookNeed;
  /** Copied from another founder, with what was changed to fit. */
  shared?: PlaybookShared;
  /** A shared one not opened yet: the link is asked for first. */
  link?: PlaybookLink;
  onLink?: () => void;
  /** A sentence Reach couldn't read: what starts it is asked for. */
  triggers?: PlaybookTriggers;
  /** While it is on, what changing its steps takes (the waitlist: "close the page first"). */
  lockedNote?: string;
  /** Its own part lists its steps (Check before send's checks): no recipe card repeats them. */
  noRecipe?: boolean;
  fixedRecipe?: boolean;
  noToggle?: boolean;
  onReadStep?: (id: string) => void;
  /** An event her app doesn't send yet: how to send it, in a sheet (C-037). */
  event?: PlaybookEvent;
  /** While it is off: what happens to the people in it. */
  offNote?: string;
  /** Its numbers since it went on, what they cost and who is in it; opens the flow it runs as. */
  numbers?: PlaybookNumbers;
  onNumbers?: () => void;
  /** Made from a sentence: the box, and whether the steps wait for "Looks right". */
  sentence?: SentenceBoxProps;
  fromSentence?: boolean;
  onCheck?: () => void;
  edited?: boolean;
  editing?: string;
  editSignature?: string;
  editValue?: string;
  editBody?: string;
  /** A starter (C-082): what it did, what it covers, and the one place to change it. */
  starter?: PlaybookStarterProps;
  /** A series of emails (C-034): each email's numbers, who is next and what waits. */
  series?: PlaybookSeriesProps;
  /** When it stops for someone (C-138): they reply, do something, unsubscribe; hers to change. */
  stops?: FlowStopsProps;
  /** The waitlist (C-035): its page, link and code, the reward, the line, letting people in. */
  waitlist?: WaitlistPartsProps;
  /** The one primary when it isn't "Turn on" ("Let people in", "Open your page", C-035), and its line. */
  primaryAction?: { label: string; onPress: () => void; hint?: string };
  /**
   * Under "Turn on": what it starts and what it turns off ("Turns off “Welcome new people” ·
   * nothing goes now"). Left out, it says nothing goes until the next person gets in.
   */
  turnOnHint?: string;
  /** The playbooks beside it on a tablet or a computer (the desk's list pane). */
  list?: PlaybookListProps;
  listLoad?: Load;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /** Turns it on (it starts as a flow), or off. */
  onToggle: () => void;
  onAdd: () => void;
  onEdit: (id: string) => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
  /** The step she just removed, said in a toast whose Undo puts it back (SEND-04). */
  removed?: string;
  onUndo?: () => void;
  onDismissRemoved?: () => void;
  onChoose: (id: string, option: string) => void;
  onEditValue?: (value: string) => void;
  onEditBody?: (value: string) => void;
  onSave?: () => void;
  onCloseEdit?: () => void;
}

/** The one primary's words and what it does: "Open it" for a shared link, else "Turn on" when it can. */
interface PrimaryButton {
  label: string;
  onPress?: () => void;
  disabled?: boolean;
  /** One line under it: what it starts, and what it turns off. */
  hint?: string;
}

function usePrimary(p: PlaybookViewProps): PrimaryButton | undefined {
  const t = useT();
  if (p.link) {
    return {
      label: t('app.playbook.link.open'),
      onPress: p.onLink,
      disabled: p.offline || p.link.value.trim() === '',
    };
  }
  if (p.primaryAction) return { ...p.primaryAction, disabled: p.offline };
  // Steps made from a sentence wait for "Looks right" before they can be turned on.
  if (p.noToggle || p.status !== 'ready' || p.fromSentence || p.steps.length === 0)
    return undefined;
  return {
    label: t('app.playbook.turnOn'),
    onPress: p.onToggle,
    disabled: p.offline,
    // What it starts and what it turns off, said at the button (look C: one line under it).
    hint: p.turnOnHint ?? t('app.playbook.hint.ready'),
  };
}

/** The button, the bar's whole width, with its one line under it. */
function Primary({ b }: { b: PrimaryButton }) {
  return (
    <View style={styles.primary}>
      <Button size="lg" fullWidth disabled={b.disabled} onPress={b.onPress}>
        {b.label}
      </Button>
      {b.hint ? (
        <Text variant="caption" color="text-muted" align="center">
          {b.hint}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * One playbook (C-033, `/flows/playbooks/[id]`). "Turn on" starts the recipe on the screen as a
 * flow; nothing is sent while she looks. On a phone it is a pushed screen with "Turn on" the bar's
 * whole width and what it starts said under it; on a tablet or a computer it is the desk's detail,
 * beside the list, with the same button and line ending the column, under the recipe and the fold.
 */
export function PlaybookView(p: PlaybookViewProps) {
  const size = useSize();
  const b = usePrimary(p);
  if (size !== 'phone' && p.list) {
    return (
      <>
        <Desk p={p} b={b} list={p.list} />
        <Removed p={p} />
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
      wide
      primary={b ? <Primary b={b} /> : undefined}
      overlay={<Removed p={p} />}
    >
      <PlaybookBody p={p} />
    </PageFrame>
  );
}

/** A removed step, said in a toast whose Undo puts it back (SEND-04). */
function Removed({ p }: { p: PlaybookViewProps }) {
  const t = useT();
  return (
    <RemovedToast
      message={p.removed ? t('app.flows.removed', { step: p.removed }) : undefined}
      undo={t('app.flows.undo')}
      onUndo={p.onUndo}
      onDismiss={p.onDismissRemoved}
    />
  );
}

/** On a tablet or a computer: the desk's detail, beside the list. */
function Desk({
  p,
  b,
  list,
}: {
  p: PlaybookViewProps;
  b?: PrimaryButton;
  list: PlaybookListProps;
}) {
  const size = useSize();
  return (
    <ListDetail
      size={size}
      list={<PlaybooksPane p={list} load={p.listLoad} onRetry={p.onRetry} />}
      detail={
        <PaneBody
          padded
          head={<PaneHead title={p.name} detail />}
          title={p.name}
          load={p.load}
          offline={p.offline}
          onRetry={p.onRetry}
        >
          <PlaybookBody p={p} desk />
          {b ? (
            <View style={styles.end}>
              <Primary b={b} />
            </View>
          ) : null}
        </PaneBody>
      }
      hint=""
    />
  );
}

const styles = StyleSheet.create((theme) => ({
  primary: { width: '100%', gap: theme.space['space-2'] },
  /** On a tablet or a computer the button ends the column, never a column-wide slab (SEND-13). */
  end: { width: '50%', alignSelf: 'flex-end' },
}));
