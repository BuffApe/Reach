// The prepaid balance (C-012): the balance with its loading, error and offline states, running low,
// zero, adding money (choose, at the provider's sheet, failed, done), the line on Home, and the same
// at a tablet and a computer.
import { formatDate } from '@buffcore/i18n';
import { amounts as amountChoices, CHOSEN, type Entry, minimumCents } from './data/balance.ts';
import { BALANCE, exactCents, fine, PEOPLE, PER_EMAIL_CENTS, perEmail, usd } from './data/facts.ts';
import { MONTH_ON, monthOn, NOW, sendEntries } from './data/ledger.ts';
import { maya, siteReadCostCents, starterBalanceCents, workspace } from './data/maya.ts';
import { dayAt } from './day-words.ts';
import { one, type Scene, shell, tap, withStates } from './scene-kit.ts';

/**
 * The line over Home's greeting in a scene: the prototype's now (or a month on), in her time zone,
 * never the clock. Every Home scene takes it from here.
 */
/** Maya's face beside Home's greeting, the same in every Home scene. */
export const homeMe = { name: maya.name, hue: maya.hue };

export const homeDay = (at: string = NOW): string =>
  formatDate('en-US', at, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    timeZone: workspace.timeZone,
  });

const draw = (id: string, what: string, time: string, amount: string, kind: string) => ({
  id,
  what,
  time,
  amount,
  kind,
});

const starter = draw(
  'e1',
  'Your starter credit',
  'Nov 14, 8:50 AM',
  `+${usd(starterBalanceCents)}`,
  'credit',
);
const site = draw(
  'e2',
  'Reading your website',
  'Nov 14, 8:58 AM',
  `−${usd(siteReadCostCents)}`,
  'draw',
);
const first = draw('e3', 'Your first email to yourself', 'Nov 14, 9:02 AM', 'Free', 'free');
/**
 * Her history from the ledger, newest first: each send's emails, what they added to the one running
 * total, and the cents it reached on that line. The flow and template screens say the same.
 */
const lines = (entries: readonly Entry[]) =>
  [...entries].reverse().map((e) => {
    const time = dayAt('en-US', e.at, true);
    if (!e.sends) return draw(e.id, 'Writing an update with AI', time, `−${usd(e.cents)}`, 'draw');
    const n = e.sends.sent;
    // The end says only what moved the balance; a line that reached no cent is "In the total" (HOME-21).
    return {
      ...draw(
        e.id,
        `${e.sends.name}: ${n.toLocaleString('en-US')} ${n === 1 ? 'email' : 'emails'}`,
        `${time} · about ${fine(exactCents(n))}`,
        e.cents === 0 ? 'In the total' : `−${usd(e.cents)}`,
        'draw',
      ),
      ...(e.cents === 0 ? { inTotal: true } : {}),
    };
  });
const flows = lines(sendEntries);

/** A month on: low leaves a little, empty leaves nothing. */
const month = (level: 'low' | 'zero') => {
  const m = monthOn(level);
  return {
    cents: starterBalanceCents - siteReadCostCents - m.taken,
    draws: [...lines(m.extra), first, site, starter],
  };
};
const low = month('low');
const zero = month('zero');
const LOW = low.cents;
/** Running low says about how many emails are left, to two figures (HOME-08). */
const lowLeft = Number((LOW / PER_EMAIL_CENTS).toPrecision(2));

export const balance = {
  ...shell,
  balance: usd(BALANCE),
  level: 'ok',
  freeLeft: 5,
  rate: perEmail('en-US'),
  draws: [...flows, first, site, starter],
  onAdd: tap,
};

/** The amounts she can add, from the model; she picks one of them. */
const amounts = amountChoices.map((cents) => ({ id: String(cents), label: usd(cents) }));
const chosen = { selected: String(CHOSEN) };

const add = {
  ...shell,
  balance: usd(BALANCE),
  status: 'choose',
  amounts,
  minimum: usd(minimumCents),
  onSelect: tap,
  onPay: tap,
  onDone: tap,
};

const home = {
  ...shell,
  name: 'Maya',
  // A month on, when her balance has run low.
  today: homeDay(MONTH_ON),
  me: homeMe,
  balance: usd(BALANCE),
  siteRead: true,
  emailSent: true,
  peopleCount: PEOPLE.total,
  domain: 'ready',
  next: 'update',
  onBalance: tap,
  // She is the Owner: at zero Add money leads Home's card, and when low it follows the hint (HOME-04).
  onAddMoney: tap,
  onNext: tap,
  onPeople: tap,
};

const frames = ['tablet', 'desktop'] as const;

export const balanceScenes: Scene[] = [
  ...withStates('prepaid-balance', 'Balance', 'ShellBalanceView', balance),
  one('balance-low', 'Balance · a month on, running low', 'ShellBalanceView', {
    ...balance,
    balance: usd(LOW),
    level: 'low',
    emailsLeft: lowLeft,
    draws: low.draws,
  }),
  one('balance-zero', 'Balance · a month on, zero, sending paused', 'ShellBalanceView', {
    ...balance,
    balance: usd(zero.cents),
    level: 'zero',
    draws: zero.draws,
  }),
  one('balance-add', 'Add money · choose an amount', 'ShellAddMoneyView', add),
  one('balance-add-chosen', `Add money · ${usd(CHOSEN)} chosen`, 'ShellAddMoneyView', {
    ...add,
    ...chosen,
  }),
  one('balance-paying', "Add money · at Stripe's page", 'ShellAddMoneyView', {
    ...add,
    status: 'paying',
    ...chosen,
  }),
  one('balance-failed', "Add money · payment didn't go through", 'ShellAddMoneyView', {
    ...add,
    status: 'failed',
    ...chosen,
  }),
  one('balance-done', 'Add money · done', 'ShellAddMoneyView', {
    ...add,
    status: 'done',
    selected: String(CHOSEN),
    added: usd(CHOSEN),
    balance: usd(BALANCE + CHOSEN),
  }),
  one('home-balance-low', 'Home · balance running low', 'ShellHomeView', {
    ...home,
    balance: usd(LOW),
    balanceLevel: 'low',
  }),
  one('home-balance-zero', 'Home · balance zero', 'ShellHomeView', {
    ...home,
    balance: usd(zero.cents),
    balanceLevel: 'zero',
  }),
  ...frames.flatMap((f) => [
    {
      ...one(`${f}-balance`, `Balance · ${f}`, 'ShellBalanceView', {
        ...balance,
        balance: usd(LOW),
        level: 'low',
        emailsLeft: lowLeft,
        draws: low.draws,
      }),
      frame: f,
    } as Scene,
    {
      ...one(`${f}-balance-add`, `Add money · ${f}`, 'ShellAddMoneyView', { ...add, ...chosen }),
      frame: f,
    } as Scene,
  ]),
];

export const balanceFlows = [
  {
    key: 'prepaid-balance-flow',
    title: 'Run low, run out, add money',
    steps: [
      { scene: 'home-balance-low', caption: 'Home: running low leads the card, with Add money.' },
      { scene: 'balance-low', caption: 'Her balance, a heads-up, and what it was spent on.' },
      {
        scene: 'balance-zero',
        caption: 'At zero sending stops; what still works is said plainly.',
      },
      { scene: 'balance-add', caption: `Add money: the minimum is ${usd(minimumCents)}.` },
      {
        scene: 'balance-add-chosen',
        caption: `She picks ${usd(CHOSEN)}; payment is on the provider’s page.`,
      },
      { scene: 'balance-failed', caption: "If it doesn't go through, nothing was charged." },
      { scene: 'balance-done', caption: 'It went through, and her balance shows it.' },
    ],
  },
];
