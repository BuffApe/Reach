import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { Recipe, type RecipeProps, type RecipeStep } from './Recipe.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** Every state of the recipe, light and dark: empty, from a sentence, edited, needs a choice, unclear. */
export function RecipeShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.recipe.${key}`);
  const steps: RecipeStep[] = [
    { id: 'when', kind: 'when', title: word('when'), confidenceLabel: word('sure') },
    {
      id: 'decide',
      kind: 'decide',
      title: word('decide'),
      options: [
        { id: 'free', label: word('free') },
        { id: 'paid', label: word('paid') },
      ],
      chosen: 'free',
      confidenceLabel: word('sure'),
    },
    {
      id: 'mail',
      kind: 'do',
      title: word('email'),
      body: word('body'),
      detail: word('twice'),
      confidenceLabel: word('sure'),
    },
    { id: 'tell', kind: 'do', title: word('tell') },
  ];
  const sentence = {
    label: word('sentenceLabel'),
    hint: word('sentenceHint'),
    value: word('sentence'),
    onChange: noop,
    buttonLabel: word('make'),
    onSubmit: noop,
  };
  const base: RecipeProps = {
    steps,
    words: {
      when: word('kindWhen'),
      decide: word('kindDecide'),
      do: word('kindDo'),
      add: word('add'),
      edit: word('edit'),
      remove: word('remove'),
      moveUp: word('up'),
      moveDown: word('down'),
      looksRight: word('looksRight'),
      fromSentence: word('fromSentence'),
      edited: word('edited'),
      fixIt: word('fixIt'),
      emptyTitle: word('emptyTitle'),
      emptyBody: word('emptyBody'),
      editTitle: word('editTitle'),
      stepLabel: word('stepLabel'),
      bodyLabel: word('bodyLabel'),
      save: word('save'),
      close: word('close'),
    },
    onAdd: noop,
    onEdit: noop,
    onMove: noop,
    onRemove: noop,
    onChoose: noop,
  };
  const withProblem = (kind: 'choice' | 'unclear'): RecipeStep[] =>
    steps.map((s) =>
      s.id === (kind === 'choice' ? 'decide' : 'tell')
        ? {
            ...s,
            chosen: kind === 'choice' ? undefined : s.chosen,
            problem: kind,
            problemLabel: word(kind === 'choice' ? 'needsChoice' : 'unclear'),
          }
        : s,
    );
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.recipe.empty')}>
        <Recipe {...base} steps={[]} sentence={{ ...sentence, value: '' }} />
      </State>
      <State caption={t('design.state.recipe.sentence')}>
        <Recipe {...base} sentence={sentence} fromSentence onConfirm={noop} />
      </State>
      <State caption={t('design.state.recipe.edited')}>
        <Recipe {...base} edited />
      </State>
      <State caption={t('design.state.recipe.chosen')}>
        <Recipe
          {...base}
          steps={steps.map((s) => (s.id === 'decide' ? { ...s, chosen: 'paid' } : s))}
        />
      </State>
      <State caption={t('design.state.recipe.locked')}>
        <Recipe {...base} locked />
      </State>
      <State caption={t('design.state.recipe.underStart')}>
        <Recipe
          {...base}
          underStart={
            <Text variant="body-sm" weight="medium" color="text-body">
              {word('stops')}
            </Text>
          }
        />
      </State>
      <State caption={t('design.state.recipe.choice')}>
        <Recipe {...base} steps={withProblem('choice')} fromSentence onConfirm={noop} />
      </State>
      <State caption={t('design.state.recipe.unclear')}>
        <Recipe {...base} steps={withProblem('unclear')} fromSentence onConfirm={noop} />
      </State>
      <State caption={t('design.state.recipe.working')}>
        <Recipe {...base} steps={[]} sentence={{ ...sentence, working: true }} />
      </State>
      <State caption={t('design.state.recipe.cannot')}>
        <Recipe {...base} steps={[]} sentence={{ ...sentence, problem: word('cannotMake') }} />
      </State>
    </Board>
  );
}
