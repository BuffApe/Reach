/**
 * What Resume lets go on her results (SEND-02), as `flows` says it: Thursday's update, approved before the bounce
 * rule paused sending, to her beta users who agreed less the addresses Reach has stopped, and the most it takes;
 * then her marketing flows that are on. Made up, never real.
 */
import { sampleFlows } from './flows.ts';
import { updateSend } from './sends.ts';
import { costCents, suppressed } from './update.ts';

const people = updateSend.to.length - suppressed;

export const WAITING_UPDATE = {
  id: 'update-thursday-search',
  subject: 'Search now finds words inside your notes',
  /** Its words, as she approved them: the card Reach's pause holds shows it (CONSOLE-04). */
  body: 'Hi there,\n\nSearch now looks inside your notes, not only their titles: type a word and every note with it comes up.\n\nReply if it misses one.',
  updates: 1,
  people,
  atMostCents: costCents(people),
};

/** How many of her marketing flows carry on after it: the ones that are on. */
export const WAITING_FLOW_COUNT = sampleFlows().filter(
  (f) => f.topic !== null && f.status !== 'off',
).length;
