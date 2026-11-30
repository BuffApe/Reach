// Journey 2 (C-013, C-014): the people behind a count, by name: who gets the update, who it
// skips and why, and who opened it or bounced, each list as the live screen shows it. The scenes
// are in scenes-results.ts. Sample text, in English.

import { formatDate } from '@buffcore/i18n';
import { FATIGUE_LIMIT, RESULTS, everyone as roster, UPDATE, updateSend } from './data/facts.ts';
import { moreNames } from './data/more-people.ts';
import { people as everyone, hueFor } from './data/people.ts';
import { fatiguedAt } from './data/topics.ts';
import { named, risky } from './data/update.ts';
import { shell, tap } from './scene-kit.ts';
import { sourceOf } from './scenes-list.ts';

const person = (id: string, name: string, note: string) => ({
  id,
  name,
  note,
  hue: hueFor(name),
});
type Row = ReturnType<typeof person>;
/** The named people, and the rest of the count by name behind "and N more", as the live screen. */
const listOf = (shown: Row[], total: number) => {
  const n = total - shown.length;
  const taken = everyone.map((x) => x.name);
  return {
    people: shown,
    more: `and ${n} more`,
    rest: moreNames(n, taken).map((name, i) =>
      person(`more-${i}`, name, shown[i % shown.length]?.note ?? ''),
    ),
  };
};
const pageOf = {
  ...shell,
  onBack: tap,
  onPerson: tap,
};

/** Everyone the update goes to, and everyone it skips, from the list: each with where or why. */
const toAll = roster
  .filter((p) => updateSend.to.includes(p.id))
  .map((p) => person(p.id, p.name, sourceOf(p.consent.email)));
const skippedAll = roster
  .filter((p) => updateSend.skipped.includes(p.id))
  .map((p) => {
    const e = p.consent.email;
    const why =
      e.state === 'stopped' && e.at
        ? `Asked us to stop, ${formatDate('en-US', e.at, { dateStyle: 'medium' })}`
        : "Hasn't answered";
    return person(p.id, p.name, why);
  });
/** Some by name, then the rest of the same list behind "and N more". */
const fromList = (all: Row[], shown: number) => ({
  people: all.slice(0, shown),
  more: `and ${all.length - shown} more`,
  rest: all.slice(shown),
});
export const recipients = {
  ...pageOf,
  title: 'Who gets it',
  intro: 'Your people tagged "beta user" who agreed to the topic below.',
  topics: {
    options: [
      { id: 'newsletter', label: 'Newsletter' },
      { id: 'updates', label: 'Product updates' },
      { id: 'offers', label: 'Offers' },
    ],
    selected: 'updates',
    onSelect: tap,
  },
  ...fromList(toAll, 5),
};
export const unagreed = {
  ...pageOf,
  title: `${UPDATE.skipped} people haven't agreed`,
  intro: 'Skipped until they agree, each with why. Nobody who asked us to stop is asked.',
  ...fromList(skippedAll, 3),
  cta: { label: 'Ask them first', onPress: tap },
};
export const fatigued = {
  ...pageOf,
  title: 'Skipped for too many emails',
  intro:
    'They already got as many emails from you this week as your limit allows, so they are skipped this time. They get the next one.',
  ...listOf(
    named.fatigued.map((x, i) => person(`f${i}`, x.who, "Already at this week's limit")),
    fatiguedAt(FATIGUE_LIMIT),
  ),
  cta: { label: 'Change the limit', onPress: tap },
};
export const opened = {
  ...pageOf,
  title: 'Opened it',
  intro: 'Who opened it. Counts update for a few days after it goes out.',
  ...listOf(
    [
      person('p1', 'Priya Nair', 'Opened it'),
      person('p2', 'Marcus Bell', 'Opened it'),
      person('p5', 'Dana Whitfield', 'Opened it'),
      person('p8', 'Wen Zhao', 'Opened it'),
    ],
    RESULTS.opened,
  ),
};
export const bounced = {
  ...pageOf,
  title: 'Bounced',
  intro: 'The addresses that bounced: the address does not exist, or the mailbox is full.',
  action: "Reach has stopped emailing these addresses. Resume sending won't send to them.",
  ...listOf(
    [
      person('b1', named.bounced[0]?.who ?? '', "That address doesn't exist"),
      person('b2', named.bounced[1]?.who ?? '', 'Their mailbox is full'),
    ],
    risky.bounced,
  ),
};
