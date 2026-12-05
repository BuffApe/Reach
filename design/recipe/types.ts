/** The three kinds of step in a recipe: when it starts, what it decides, what it does. */
export type StepKind = 'when' | 'decide' | 'do';

export interface RecipeOption {
  id: string;
  label: string;
}

export interface RecipeStep {
  id: string;
  kind: StepKind;
  /** The step in plain words ("When someone's trial ends without paying"). */
  title: string;
  /**
   * What its sheet heads with when that isn't the row's title: a wait she is setting that can't be
   * kept yet reads her draft back ("Then, 400 days later"), while the row keeps the last that fit.
   */
  sheetTitle?: string;
  detail?: string;
  /** A send step's whole email, read and changed in the step's sheet; `{first name}` is a variable. */
  body?: string;
  /** A "decide" step's choices, and the one chosen. */
  options?: readonly RecipeOption[];
  chosen?: string;
  /** How sure it is ("Sure about this"), for a step the AI made from a sentence. */
  confidenceLabel?: string;
  /** `choice`: the step needs the owner to pick. `unclear`: it could not be understood. */
  problem?: 'choice' | 'unclear';
  /** Says what is wrong, in plain words. */
  problemLabel?: string;
}

/** The words of the recipe, through the caller's `t()`. */
export interface RecipeWords {
  when: string;
  decide: string;
  do: string;
  add: string;
  edit: string;
  remove: string;
  moveUp: string;
  moveDown: string;
  /** The button that confirms steps made from a sentence ("Looks right"). */
  looksRight: string;
  /** Said above steps made from a sentence ("Here is what we understood. Check each step."). */
  fromSentence: string;
  edited: string;
  /** The button that fixes a step that could not be understood ("Say it again"). */
  fixIt: string;
  emptyTitle: string;
  emptyBody: string;
  editTitle: string;
  stepLabel: string;
  /** The label of a send step's whole email in its sheet ("The email"). */
  bodyLabel: string;
  save: string;
  close: string;
  /** Said in the sheet of what starts it, when nothing there can change ("What starts it stays first"). */
  fixed?: string;
}

export interface SentenceBoxProps {
  /** "Say what should happen". */
  label: string;
  hint?: string;
  value: string;
  onChange: (value: string) => void;
  /** "Make the steps". */
  buttonLabel: string;
  onSubmit: () => void;
  /** It is turning the sentence into steps. */
  working?: boolean;
  /** Said when the sentence could not be turned into steps. */
  problem?: string;
}
