// The pieces a flow's scenes share (C-068): its steps as the screen says them, their settings, what
// a flow costs, and whom it may email and skipped, from the one model. Sample text, in English.
import { formatDate } from '@buffcore/i18n';
import { zoneWords } from '../apps/app/src/screens/flow-timing.ts';
import {
  byName,
  costWords,
  namesOf,
  perEmail,
  sendOf,
  skippedNames,
  spentWords,
} from './data/facts.ts';
import { workspace } from './data/maya.ts';
import { READY_MADE } from './data/product-data.ts';
import { templates } from './data/templates.ts';
import { RECENT_EVENTS, timingFrom } from './data/timing.ts';
import { shell, tap } from './scene-kit.ts';

const many = (n: number, one: string, other: string) => (n === 1 ? `1 ${one}` : `${n} ${other}`);
const skips = (n: number) => (n === 0 ? 'nobody skipped' : `${n} skipped: tap to see who and why`);

/** Why someone is skipped, as their record says it. */
export const whyWords = (name: string) => {
  const e = byName(name)?.consent.email;
  if (e?.state === 'stopped' && e.at) {
    return `${name}: asked us to stop on ${formatDate('en-US', e.at, { dateStyle: 'medium' })}`;
  }
  return `${name}: ${e?.state === 'not-agreed' ? 'said no' : "hasn't answered"}`;
};

export const RULE = "Only people who agreed to product updates and haven't asked us to stop";

/** Whom a flow may email, how many it reached and skipped, and why: from the sends list. */
export function audienceFor(flow: string, transactional = false) {
  const s = sendOf(flow);
  const sent = s?.to.length ?? 0;
  if (transactional) {
    return {
      rule: 'Everyone it is for: a receipt, a code or a reset needs no yes, so nobody is skipped',
      counts: sent === 0 ? 'None sent yet' : `${sent} sent so far`,
      skipped: [],
    };
  }
  const got = namesOf(s).length;
  const skipped = skippedNames(s);
  return {
    rule: RULE,
    counts: `${got === 0 ? 'Nobody has got it yet' : `${many(got, 'person', 'people')} got it`} · ${skips(skipped.length)}`,
    skipped: skipped.map(whyWords),
  };
}

/** A new flow checked against consent today: how many match and how many it skips. */
export const todayFor = (match: number, skipped: readonly string[]) => ({
  rule: RULE,
  counts: `${match === 0 ? 'Nobody matches today' : `${match} ${match === 1 ? 'matches' : 'match'} today`} · ${skips(skipped.length)}`,
  skipped: skipped.map(whyWords),
});

/** An ask's audience: its rule, how many it goes to and skips, and each one skipped with why. */
export const askFor = (rule: 'consent' | 'topic', to: number, skipped: readonly string[]) => ({
  rule:
    rule === 'consent'
      ? "Only people who haven't answered: never anyone who asked us to stop"
      : "Only people who agreed to email and haven't asked us to stop",
  counts: `${to === 0 ? 'Nobody gets it' : `${to} ${to === 1 ? 'person gets' : 'people get'} it`} · ${skips(skipped.length)}`,
  skipped: skipped.map(whyWords),
});

export const hello = 'hello@lumennotes.example';
export const opt = (id: string, label: string) => ({ id, label });
export const setting = (id: string, label: string, options: object[], selected: string) => ({
  id,
  label,
  options,
  selected,
  onSelect: tap,
});

/** What a step says under its title: a send step's email opening, and one quiet detail line. */
type StepWords = { body?: string; detail?: string };

/** A step as the recipe draws it (SEND-03): its kind, its title, its words, and its sheet's settings. */
export const step = (
  id: string,
  kind: string,
  title: string,
  words: StepWords = {},
  extra = {},
) => ({
  id,
  kind,
  title,
  ...words,
  settings: [],
  ...extra,
});
/** A send step's opening, with each `{variable}` a chip, and the line it goes from. */
export const sendLines = (_subject: string, first: string, from = hello): StepWords => ({
  body: first,
  detail: `From ${from}`,
});
export const tells: StepWords = { detail: 'Tells you with a push on your phone' };
/** A step that tells her of a reply, in a flow a reply stops: both happen (C-144). */
export const tellsOnReply: StepWords = {
  detail: 'A reply stops it for them, and tells you with a push on your phone',
};
const lines = [
  opt(hello, hello),
  opt('billing@lumennotes.example', 'billing@lumennotes.example'),
  opt('support@lumennotes.example', 'support@lumennotes.example'),
];
const written = (x: { id: string }) => (READY_MADE as readonly string[]).includes(x.id);
type Named = { id: string; name: string };
/**
 * The Send step's one choice (C-135), as rows: her templates first (`mine`, then the rest of hers),
 * then the emails Reach wrote, under a quiet head of their own. One row of either is chosen.
 */
export const sendChoice = (selected: string, mine: readonly Named[] = []) => ({
  ...setting(
    'template',
    'Your templates',
    [...mine, ...templates.filter((x) => !written(x))].map((x) => opt(x.id, x.name)),
    selected,
  ),
  rows: true,
  more: {
    label: 'Written by Reach',
    options: templates.filter(written).map((x) => opt(x.id, x.name)),
  },
});
/** A send step's sheet: which email, and the line it goes from. */
export const sendOpen = (template = 'welcome', line = hello, mine: readonly Named[] = []) => [
  sendChoice(template, mine),
  setting('line', 'Sent from', lines, line),
];
/** A wait's own sheet (C-138): two days, as the trial flow waits, from her product's last events. */
export const waitSheet = {
  timing: timingFrom('2d'),
  events: RECENT_EVENTS,
  zone: zoneWords('en', workspace.timeZone),
  onChange: tap,
};
/** "Stop when…" under the recipe (C-138): a reply on, and her product's events that stop it. */
export const stopsFor = (events: string[] = []) => ({
  reply: true,
  events,
  recent: RECENT_EVENTS.filter((e) => !events.includes(e)),
  onReply: tap,
  onAdding: tap,
  onAdd: tap,
  onRemove: tap,
});
export const welcomeSend = sendLines(
  'Welcome to {product}',
  'Hi {first name}, welcome. Reply to this email and I will read it myself.',
);
/** The trial's two emails, each worded for when it goes: after the trial ended. */
export const endedSend = sendLines(
  'Your trial has ended',
  'Hi {first name}, your {plan name} trial has ended. Your notes are all still here: pick…',
);
export const followSend = sendLines(
  'Still thinking it over?',
  'Hi {first name}, your trial ended a few days ago. If something got in the way, reply an…',
);
export const welcomeSteps = [
  step('when', 'when', 'Someone joins your list'),
  step('mail', 'do', 'Send the Welcome email', welcomeSend, { canPreview: true }),
  step('tell', 'do', 'Tell me if they reply', tellsOnReply),
];
export const trialSteps = [
  step('when', 'when', 'A trial ends without paying'),
  // The recipe reads the timing back (C-138).
  step('wait', 'do', 'Then, 2 days later'),
  step('mail', 'do', 'Send the Trial ended email', endedSend, { canPreview: true }),
  step('tell', 'do', 'Tell me when they reply', tellsOnReply),
];
/** The step whose sheet is open, with its settings: the scene's `editing` names it too. */
export const withOpen = (steps: { id: string }[], id: string, extra: object) =>
  steps.map((s) => (s.id === id ? { ...s, ...extra } : s));

/** Her balance on a flow's screens: the one the rail shows. */
export const balance = shell.balance;
const emails = (n: number) => `${n} ${n === 1 ? 'email' : 'emails'}`;
/** What a flow costs: per email, from her balance as fractions reach a cent, and what it has taken. */
export const costOf = (sent: number) =>
  `About ${perEmail('en-US')} per email, from your balance of ${balance}. ${sent === 0 ? 'None sent yet.' : `${emails(sent)} so far: ${spentWords(sent)}.`}`;
/** What turning a new flow on does for the people who match today, and what it costs them. */
export const matchesBody = (n: number) =>
  n === 0
    ? 'When you turn it on, anyone new who matches gets it. Until then it costs nothing.'
    : `When you turn it on, ${n === 1 ? `this ${n} person gets` : `these ${n} people get`} the first email at 10:00 AM their time, then anyone new who matches. That costs ${costWords(n)} for them, from your balance of ${balance}.`;
/** A flow's finished people by name, from the sends list; the count opens the rest. */
export const reachedGroup = (flow: string) => {
  const all = namesOf(sendOf(flow));
  const names = all.slice(0, 3);
  return {
    id: 'finished',
    title: 'Finished',
    names,
    more: all.length > 3 ? `and ${all.length - 3} more` : undefined,
    rest: all.slice(3),
  };
};
export const offNote = (n: number) =>
  `While it is off, nobody new gets in. ${
    n === 0
      ? 'Nobody is in it now.'
      : n === 1
        ? `The ${n} person in it waits where they are, and carries on when you turn it back on.`
        : `The ${n} people in it wait where they are, and carry on when you turn it back on.`
  }`;
