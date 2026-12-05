// The playbook scenes' props (C-033): the list's rows, one playbook's page from its own data, the
// asks before one opens, and Home a week on. Sample text, in English, from the playbooks' own data.
// The check-in J4 turned on is the welcome series' third email now (PLAY-06), so the list a week on
// and Home's card are the series', in the words its own page uses.
import { DRAFT_CENTS, fine, PEOPLE, perEmail, usd } from './data/facts.ts';
import { sampleFlows } from './data/flows.ts';
import { NOW } from './data/ledger.ts';
import { type PlaybookRec, playbooks, WEEK_MS } from './data/playbooks.ts';
import { laterPlaybooks, PER_TEXT_CENTS } from './data/playbooks-later.ts';
import { WELCOME_SENT, welcome } from './data/welcome.ts';
import { readWaits } from './flows-timing-steps.ts';
import { homePlaybook } from './playbook-home.ts';
import { reachOf } from './playbooks-flow.ts';
import { shell, tap } from './scene-kit.ts';
import { homeDay, homeMe } from './scenes-balance.ts';
import { commonFor } from './scenes-inbox-kit.ts';
import { seed } from './seeds.ts';

const row = (p: PlaybookRec, end?: string) => ({
  id: p.id,
  icon: p.icon,
  name: p.name,
  line: p.line,
  end,
});
const starters = playbooks.filter((p) => p.starter);
const ready = playbooks.filter((p) => !p.starter);
const own = { onOpen: tap, onShared: tap, onSentence: tap };

/** The list: the starters running, the founder playbooks ready (seven), the small-business ones later. */
export const listRows = {
  ...own,
  running: starters.map((p) => row(p)),
  ready: ready.map((p) => row(p)),
  later: laterPlaybooks.map((p) => row(p)),
};
export const list = { ...shell, ...listRows };

/** The list a week after the welcome series went on: it is running, with what it did. */
export const listOnRows = {
  ...listRows,
  running: [...listRows.running, row(welcome, `${WELCOME_SENT} sent`)],
  ready: ready.filter((p) => p !== welcome).map((p) => row(p)),
};
export const listOn = { ...shell, ...listOnRows };

const recipe = {
  onToggle: tap,
  onAdd: tap,
  onEdit: tap,
  onMove: tap,
  onRemove: tap,
  onChoose: tap,
  onNumbers: tap,
  onCheck: tap,
  onLink: tap,
};
const rate = perEmail('en-US');
const looking = 'Nothing goes while you look at it.';
const costOn = `About ${rate} an email, from your balance of ${shell.balance}.`;
const gate =
  'Every email it sends passes the same checks as any send: whether they agreed, quiet hours, how many they had this week, and the unsubscribe link. One that fails is held, and you are told why.';

/** One playbook before it is on: its recipe, one line of who, cost and checks, the rest folded. */
export const detail = (p: PlaybookRec) => {
  const reach = reachOf(p, p.steps);
  return {
    ...shell,
    ...recipe,
    name: p.name,
    line: p.line,
    status: p.later ? 'later' : 'ready',
    // Its waits read back as a flow's do (C-138).
    steps: readWaits(p.id, p.steps, commonFor()),
    summary: `${reach.short} · about ${rate} an email · every send checked`,
    who: reach.who,
    words: p.words,
    cost: `${costOn} ${looking}`,
    gate,
  };
};

/** Missed-call text back, after the first release: a text's price and a text's checks. */
const missed = laterPlaybooks.find((p) => p.id === 'missed') ?? welcome;
const textRate = fine(PER_TEXT_CENTS);
export const laterProps = {
  ...detail(missed),
  summary: `${missed.reach.short} · about ${textRate} a text · every send checked`,
  cost: `About ${textRate} a text, from your balance, once Reach sends texts after the first release.`,
  gate: 'Every text it sends passes the same checks as any send: whether they agreed to texts, quiet hours, how many they had this week, and the STOP line. One that fails is held, and you are told why.',
};

/** Home a week on, with the welcome series' numbers and who replied on its own card. */
export const homeProps = {
  ...shell,
  name: 'Maya',
  today: homeDay(new Date(Date.parse(NOW) + WEEK_MS).toISOString()),
  me: homeMe,
  siteRead: true,
  emailSent: true,
  peopleCount: PEOPLE.total,
  domain: 'ready',
  next: 'update',
  onBalance: tap,
  onNext: tap,
  onPeople: tap,
  // The same line as the series' own page, from the same week (`playbook-home.ts`).
  playbook: homePlaybook(seed('playbook-home'), commonFor(), tap).playbook,
  onPlaybook: tap,
};

/** J4 step 1: Reaches, with its Playbooks row under the flows and templates. */
const flows = sampleFlows();
const count = (s: string) => flows.filter((f) => f.status === s).length;
export const reachesProps = {
  ...shell,
  intent: '',
  note: '',
  recent: [],
  draftCost: usd(DRAFT_CENTS),
  onNote: tap,
  onPaused: tap,
  onIntent: tap,
  onDraft: tap,
  onOpen: tap,
  flows: { help: `${count('running')} running, ${count('waiting')} waiting`, onOpen: tap },
  templates: { onOpen: tap },
  playbooks: { help: `${starters.length} on, and more ready to turn on`, onOpen: tap },
};
