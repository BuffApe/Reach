/** What the new email's screen holds that is not on the email (C-111): where she types, a sheet, a question. */
import type { WriteSheetKey, WriteViewProps } from './write-types.ts';
import type { Field } from './write-work.ts';

/** What is only on screen: the line she types in, what she typed, Cc and Bcc, a sheet. */
export interface Screen {
  field: Field;
  typed: string;
  copies: boolean;
  sheet: WriteSheetKey;
  asking: boolean;
  failed: boolean;
  /** What a forward sends on: whose email, of which day, with how many files. */
  forwarding?: WriteViewProps['forwarding'];
}

export const SCREEN: Screen = {
  field: 'to',
  typed: '',
  copies: false,
  sheet: null,
  asking: false,
  failed: false,
};

/** A draft she had not touched since it opened: nothing to save yet. */
export const FRESH = 'fresh';
