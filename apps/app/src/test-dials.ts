// What `knowledge.ai_dials` and `conversations.list_ai_kinds` say, for the app's route tests (C-075): the
// cautious start, with nobody having moved a dial, and a busy week.
import {
  DIAL_KINDS,
  type DialKind,
  type DialSetting,
  LOCKED_KINDS,
  startOf,
} from '../../../packages/knowledge/src/vocabulary.ts';

export interface DialAnswer {
  kind: DialKind;
  setting: DialSetting;
  locked: boolean;
  threshold: number;
  by: string | null;
  at: string | null;
}

/** Every dial, as a workspace starts; `over` moves some of them, by who and when. */
export const dialsAnswer = (
  over: Partial<Record<DialKind, Partial<DialAnswer>>> = {},
): { items: DialAnswer[] } => ({
  items: DIAL_KINDS.map((kind) => ({
    kind,
    setting: startOf(kind),
    locked: LOCKED_KINDS.includes(kind),
    threshold: 90,
    by: null,
    at: null,
    ...over[kind],
  })),
});

/** A week with sales leads sorted and a spam filed; three answers kept. */
export const busyWeek = {
  items: [
    {
      kind: 'sales-lead',
      count: 3,
      costMicros: 12_600,
      people: ['Omar Haddad', 'Marcus Bell', 'Tomas Rivera'],
    },
    { kind: 'spam', count: 2, costMicros: 1_000, people: ['Cold Offers'] },
    { kind: 'legal', count: 1, costMicros: 500, people: ['Ines Duarte'] },
  ],
  remembered: 3,
};

/** Before any mail. */
export const quietWeek = { items: [], remembered: 0 };
