import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceNav } from '../../../../design/components/ChoiceNav.tsx';
import { RemovedToast } from '../../../../design/components/Recipe.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import type { TemplateOption } from '../../../../design/components/TemplatePicker.tsx';
import { FlowAddStepSheet } from './FlowAddStep.tsx';
import { Audience, type FlowAudience } from './FlowAudience.tsx';
import { Duplicate, type FlowDuplicate, type FlowMatches, Matches } from './FlowNewParts.tsx';
import { type FlowAddStep, FlowRecipe, type FlowStepRow } from './FlowRecipe.tsx';
import { FlowStops, type FlowStopsProps } from './FlowStops.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export type { FlowAudience } from './FlowAudience.tsx';
export type { FlowDuplicate, FlowMatches } from './FlowNewParts.tsx';

export interface FlowNewViewProps {
  templates: readonly TemplateOption[];
  /** The template its steps came from; `null` when none did. */
  selected: string | null;
  sentence: string;
  /** Where the steps came from: nothing yet, her sentence, a template, or a sentence we could not read. */
  origin: 'none' | 'sentence' | 'template' | 'cannot';
  steps: readonly FlowStepRow[];
  /** The step whose sheet is open. */
  editing?: string;
  matches?: FlowMatches;
  /** Who it may go to, checked against consent: how many it skips today, and why. */
  audience?: FlowAudience;
  duplicate?: FlowDuplicate;
  /** Turns the running one off, so only the new one sends. */
  onDuplicateOff?: () => void;
  /** The step she just removed, said in a toast with Undo. */
  removed?: string;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /** Starts from a template; `null` starts again, from the sentence. */
  onSelect: (id: string | null) => void;
  onSentence: (text: string) => void;
  onMake: () => void;
  /** Opens a step's sheet. */
  onStep: (id: string) => void;
  onCloseStep: () => void;
  onMove: (id: string, delta: -1 | 1) => void;
  onRemove: (id: string) => void;
  onUndo: () => void;
  onDismissRemoved: () => void;
  onAdd: () => void;
  /** Add a step's sheet (C-144), from "Step by step" or under the steps. */
  add?: FlowAddStep;
  /** When it will stop for someone (C-138), set before it is made. */
  stops?: FlowStopsProps;
  /** A decide step's pick: end here, or go on (C-138). */
  onChoose?: (id: string, option: string) => void;
  /** She checked it: it is made, and off until she turns it on. */
  onConfirm: () => void;
}

/** Where the steps came from, in one quiet line with the list glyph, and Start again at its end. */
function Origin({ p }: { p: FlowNewViewProps }) {
  const t = useT();
  const name = p.templates.find((x) => x.id === p.selected)?.label;
  const words =
    p.origin === 'sentence'
      ? {
          title: t('design.recipe.fromSentence'),
          body: t('app.flows.yourSentence', { sentence: p.sentence }),
        }
      : name
        ? { title: t('app.flows.fromTemplate', { name }), body: undefined }
        : { title: t('app.flows.bySteps'), body: undefined };
  return (
    <View style={styles.origin}>
      <Icon name="list-checks" size="md" color="text-muted" />
      <View style={styles.grow}>
        <Text weight="semibold" color="text-strong">
          {words.title}
        </Text>
        {words.body ? (
          <Text variant="body-sm" color="text-muted">
            {words.body}
          </Text>
        ) : null}
      </View>
      <Button size="sm" variant="ghost" onPress={() => p.onSelect(null)}>
        {t('app.flows.again')}
      </Button>
    </View>
  );
}

/** The last way in: no steps yet, she adds each one (a flow she or her product starts). */
const BY_STEPS = '+steps';

/**
 * Where a new flow starts (SEND-17): the sentence first, in one quiet box with no label over it,
 * and what it couldn't read said under it; then the templates as rows in one card, each starting
 * its own, and last, step by step. "Make the steps" is the one primary.
 */
function Start({ p }: { p: FlowNewViewProps }) {
  const t = useT();
  const steps = {
    id: BY_STEPS,
    label: t('app.flows.bySteps'),
    sub: t('app.flows.byStepsHelp'),
    icon: 'plus' as const,
  };
  return (
    <>
      <Card>
        <TextField
          label=""
          value={p.sentence}
          onChange={p.onSentence}
          placeholder={t('design.recipe.sentenceHint')}
          variant="quiet"
          multiline
          rows={3}
        />
      </Card>
      {p.origin === 'cannot' ? (
        <StateLine tone="low" icon="circle-help" title={t('design.recipe.cannotMake')} />
      ) : null}
      <Text variant="title">{t('app.flows.orTemplate')}</Text>
      {p.templates.length === 0 ? (
        <Text color="text-muted">{t('app.flows.noTemplates')}</Text>
      ) : null}
      <ChoiceNav
        label={t('app.flows.orTemplate')}
        options={[
          ...p.templates.map((x) => ({
            id: x.id,
            label: x.label,
            sub: x.preview,
            icon: 'list-checks' as const,
          })),
          steps,
        ]}
        onSelect={(id) => (id === BY_STEPS ? p.onAdd() : p.onSelect(id))}
      />
    </>
  );
}

/**
 * A new flow (C-068, `/flows/new`), sentence first (SEND-17): she says what should happen, or
 * picks a template. Once there are steps, they lead, under one line of where they came from with
 * Start again; the box and the templates wait behind it. Under the steps, who matches today (a row
 * that opens the names, with what turning it on does and costs) and a running flow that does the
 * same job. The steps work like the flow screen's, on the recipe (SEND-03), and a removed one is
 * said in a toast with Undo. Nothing runs until she turns it on.
 */
export function FlowNewView(p: FlowNewViewProps) {
  const t = useT();
  const cannot = p.origin === 'cannot';
  const hasSteps = p.steps.length > 0 && !cannot;
  return (
    <PageFrame
      title={t('app.flows.newTitle')}
      intro={hasSteps ? undefined : t('design.recipe.sentenceLabel')}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        hasSteps ? (
          <Button size="lg" disabled={p.offline} onPress={p.onConfirm}>
            {p.origin === 'sentence' ? t('design.recipe.looksRight') : t('app.flows.use')}
          </Button>
        ) : (
          <Button size="lg" disabled={p.offline || p.sentence.trim() === ''} onPress={p.onMake}>
            {t('design.recipe.make')}
          </Button>
        )
      }
      overlay={
        <RemovedToast
          message={p.removed ? t('app.flows.removed', { step: p.removed }) : undefined}
          undo={t('app.flows.undo')}
          onUndo={p.onUndo}
          onDismiss={p.onDismissRemoved}
        />
      }
    >
      {hasSteps ? (
        <>
          <Origin p={p} />
          <FlowRecipe
            steps={p.steps}
            editing={p.editing}
            onStep={p.onStep}
            onCloseStep={p.onCloseStep}
            onMove={p.onMove}
            onRemove={p.onRemove}
            onChoose={p.onChoose}
            onAdd={p.onAdd}
            add={p.add}
          />
          {p.stops ? <FlowStops s={p.stops} /> : null}
          {p.matches ? <Matches m={p.matches} /> : null}
          {p.matches && p.audience ? <Audience a={p.audience} /> : null}
          {p.duplicate ? <Duplicate d={p.duplicate} onOff={p.onDuplicateOff} /> : null}
        </>
      ) : (
        <>
          <Start p={p} />
          {/* "Step by step" opens Add a step before there is a recipe to hold it (C-144). */}
          {p.add ? <FlowAddStepSheet add={p.add} /> : null}
        </>
      )}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  origin: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
}));
