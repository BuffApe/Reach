// Where a yes came from, in the few words a grid's cell or a row of names has room for (PEOPLE-17,
// PEOPLE-22): the build's `app.consent.short.*`, for the sample data's longer words. In English.
import { APP } from './data/roster.ts';
import { IMPORT_YES } from './data/topics.ts';

const SHORT: Record<string, string> = { [IMPORT_YES]: 'Your import', [APP]: 'Signup' };

/** "Yes in your import file" as "Your import"; words it doesn't know stay as they are. */
export const shortFrom = (from: string): string => SHORT[from] ?? from;
