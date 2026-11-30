/** The prototype's days (PEOPLE-23): the one day format, at its fixed now and in Maya's time zone. */
import { dayTime } from '../apps/app/src/screens/formats.ts';
import { NOW } from './data/ledger.ts';
import { workspace } from './data/maya.ts';

/** "Nov 15", or with `time` "Nov 17, 11:20 AM": the year only when it isn't this one. */
export const dayAt = (locale: string, at: string, time = false): string =>
  dayTime(locale, at, Date.parse(NOW), { time, timeZone: workspace.timeZone });
