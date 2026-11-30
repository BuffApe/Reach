import type { RecipeWords } from '../../../../design/components/Recipe.tsx';

/** The recipe's words, from the design system's own strings. */
export function recipeWords(t: (key: string) => string): RecipeWords {
  const w = (key: string) => t(`design.recipe.${key}`);
  return {
    when: w('kindWhen'),
    decide: w('kindDecide'),
    do: w('kindDo'),
    add: w('add'),
    edit: w('edit'),
    remove: w('remove'),
    moveUp: w('up'),
    moveDown: w('down'),
    looksRight: w('looksRight'),
    fromSentence: w('fromSentence'),
    edited: w('edited'),
    fixIt: w('fixIt'),
    emptyTitle: w('emptyTitle'),
    emptyBody: w('emptyBody'),
    editTitle: w('editTitle'),
    stepLabel: w('stepLabel'),
    bodyLabel: w('bodyLabel'),
    save: w('save'),
    close: w('close'),
    fixed: w('fixed'),
  };
}
