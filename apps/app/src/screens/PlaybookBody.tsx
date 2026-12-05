import { useT } from '@buffcore/i18n/react';
import { SettingRow, Switch, Text } from '@buffcore/ui';
import { Recipe } from '../../../../design/components/Recipe.tsx';
import { SentenceBox } from '../../../../design/recipe/SentenceBox.tsx';
import { FlowStops } from './FlowStops.tsx';
import { StopsLine, useStopsTarget } from './FlowStopsLine.tsx';
import { Fold, Head, Numbers } from './PlaybookFold.tsx';
import { LinkAsk, PlaybookNotes, TriggerAsk } from './PlaybookNotes.tsx';
import { PlaybookSeries } from './PlaybookSeries.tsx';
import { PlaybookStarter } from './PlaybookStarter.tsx';
import type { PlaybookViewProps } from './PlaybookView.tsx';
import { PlaybookWhenChips } from './PlaybookWhen.tsx';
import { recipeWords } from './recipe-words.ts';
import { WaitlistParts } from './WaitlistParts.tsx';

/** Its steps only read: it is on (or always on), or it comes after the first release. */
export const lockedOf = (p: PlaybookViewProps) =>
  p.status === 'on' || p.status === 'starter' || p.status === 'later';

/**
 * A step that only reads draws only the choice made, as its detail line: options that do nothing
 * aren't offered.
 */
const readOnly = (step: PlaybookViewProps['steps'][number]) => {
  if (!step.options) return step;
  const chosen = step.options.find((o) => o.id === step.chosen)?.label;
  return {
    ...step,
    options: undefined,
    detail: [chosen, step.detail].filter(Boolean).join(' · ') || undefined,
  };
};

/** The switch once it has been on: says on or off once, with one line under it. */
function OnOff({ p }: { p: PlaybookViewProps }) {
  const t = useT();
  const label = t(`app.playbook.switch.${p.status === 'on' ? 'on' : 'off'}`);
  const help = p.status === 'on' ? (p.next ?? t('app.playbook.switchHelp')) : p.offNote;
  return (
    <SettingRow first label={label} help={help}>
      <Switch
        on={p.status === 'on'}
        disabled={p.offline || p.noToggle}
        label={label}
        onChange={p.onToggle}
      />
    </SettingRow>
  );
}

/**
 * One playbook's content (C-033): what it does, one line of who, cost and checks, what needs
 * saying, the switch once it has been on, its numbers, the recipe with its words filled in (it only
 * reads while it is on; under what starts it, one line sums up when it stops), "Stop when…", and
 * the rest folded. On a phone its name heads it; in a desk pane the pane's head carries the name.
 */
export function PlaybookBody({ p, desk = false }: { p: PlaybookViewProps; desk?: boolean }) {
  const t = useT();
  const stops = useStopsTarget();
  const locked = lockedOf(p);
  const switchable = p.status === 'on' || p.status === 'off';
  const note =
    p.status === 'on'
      ? (p.lockedNote ?? t('app.playbook.locked'))
      : p.status === 'off'
        ? t('app.playbook.unlocked')
        : undefined;
  return (
    <>
      {/* A phone's frame names it, and a desk pane's head. */}
      <Text color="text-muted">{p.line}</Text>
      {p.when ? <PlaybookWhenChips w={p.when} /> : null}
      {p.link ? (
        <LinkAsk link={p.link} />
      ) : (
        <>
          {p.summary ? (
            <Text variant="body-sm" color="text-body">
              {p.summary}
            </Text>
          ) : null}
          <PlaybookNotes
            need={p.need}
            shared={p.shared}
            later={p.status === 'later'}
            event={p.event}
          />
          {p.starter ? <PlaybookStarter s={p.starter} desk={desk} /> : null}
          {switchable ? <OnOff p={p} /> : null}
          {p.numbers ? (
            <Numbers
              n={p.numbers}
              title={p.status === 'on' ? t('app.playbook.numbers') : undefined}
              desk={desk}
              onPress={p.onNumbers}
            />
          ) : null}
          {p.series ? <PlaybookSeries s={p.series} desk={desk} /> : null}
          {p.waitlist ? <WaitlistParts w={p.waitlist} desk={desk} /> : null}
          {p.noRecipe ? null : <Head desk={desk}>{t('app.flows.recipe')}</Head>}
          {note && !p.noRecipe ? (
            <Text variant="body-sm" color="text-muted">
              {note}
            </Text>
          ) : null}
          {p.triggers && p.sentence ? (
            // A sentence it couldn't read: the sentence as she said it, then what starts it.
            <>
              <SentenceBox {...p.sentence} problem={t('app.playbook.trigger.title')} />
              <TriggerAsk triggers={p.triggers} />
            </>
          ) : p.noRecipe ? null : (
            <Recipe
              steps={locked ? p.steps.map(readOnly) : p.steps}
              words={recipeWords(t)}
              sentence={p.sentence}
              fromSentence={p.fromSentence}
              onConfirm={p.onCheck}
              edited={p.edited}
              locked={locked || p.noToggle}
              fixed={p.fixedRecipe}
              onRead={p.onReadStep}
              flat={desk}
              onAdd={p.onAdd}
              onEdit={p.onEdit}
              onMove={p.onMove}
              onRemove={p.onRemove}
              onChoose={p.onChoose}
              editing={p.editing}
              editValue={p.editValue}
              onEditValue={p.onEditValue}
              editBody={p.editBody}
              editSettings={
                p.editSignature ? (
                  <Text variant="body-sm" color="text-muted">
                    {p.editSignature}
                  </Text>
                ) : undefined
              }
              onEditBody={p.onEditBody}
              onSave={p.onSave}
              onCloseEdit={p.onCloseEdit}
              underStart={p.stops ? <StopsLine s={p.stops} onPress={stops.reveal} /> : undefined}
            />
          )}
          {p.stops ? (
            <FlowStops s={p.stops} desk={desk} running={p.status === 'on'} target={stops.ref} />
          ) : null}
          {p.steps.length > 0 ? <Fold f={p} desk={desk} /> : null}
        </>
      )}
    </>
  );
}
