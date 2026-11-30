/**
 * Her topics as her list has them (C-059, C-064): each topic's count is the people who agree to it,
 * from their own record, so a choice on her public page moves Topics, a person's grid, the ask and
 * the update's audience at once. What the public page writes, and reads back when it opens, is here.
 */
import type { ConsentEntry, Person } from './data/people.ts';
import { agreesTo, askableFor, topicEntry } from './data/roster.ts';
import { CHOSE_FROM, CHOSE_ON, type Topic, topicsOf, visitor } from './data/topics.ts';
import { type Answer, peopleNow, personNow } from './people-now.ts';
import type { Page } from './store.ts';
import { inputs } from './topics-store.ts';

/** One topic, counted from the list: who agrees, who may be asked, and where the count comes from. */
const counted = (x: Topic, list: readonly Person[]): Topic => {
  const agreed = list.filter((p) => agreesTo(p, x.id)).length;
  // Someone answered it themselves (and hasn't stopped everything since).
  const own = list.some(
    (p) => p.topics?.[x.id] !== undefined && topicEntry(p, x.id).from === CHOSE_FROM,
  );
  return {
    ...x,
    agreed,
    askable: x.from === 'import' ? 0 : list.filter((p) => askableFor(p, x.id)).length,
    from: x.from === 'import' ? 'import' : own ? 'answers' : 'none',
  };
};

/** Her topics now: the one list every screen reads, so no two screens disagree. */
export const topicsNow = (page: Page): Topic[] => {
  const list = peopleNow(page.people);
  return topicsOf(inputs(page.topics, page.people.consent.email.agreed)).map((x) =>
    counted(x, list),
  );
};

/** What one person said about one topic by email, from their record as the page has it. */
export const answerNow = (person: Person, page: Page, topic: string): ConsentEntry =>
  topicEntry(personNow(page.people, person.id) ?? person, topic);

/** The topics the person on her page has off, as their record says now: what the page opens with. */
export function offNow(page: Page): readonly string[] {
  const p = personNow(page.people, visitor.id);
  if (!p) return visitor.off;
  return topicsNow(page)
    .filter((x) => !agreesTo(p, x.id))
    .map((x) => x.id);
}

/** Saving the page: each topic's yes or no on their record, dated, from their page. */
export function chosen(page: Page, off: readonly string[]): readonly Answer[] {
  const others = page.people.answers.filter((a) => a.id !== visitor.id);
  const mine = topicsNow(page).map(
    (x): Answer => ({
      id: visitor.id,
      topic: x.id,
      entry: {
        state: off.includes(x.id) ? 'not-agreed' : 'agreed',
        from: CHOSE_FROM,
        at: CHOSE_ON,
      },
    }),
  );
  return [...others, ...mine];
}
