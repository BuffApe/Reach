import type { RouteOutput } from '@buffcore/contracts';
import { formatList, formatMoney, type T } from '@buffcore/i18n';
import type { getPlaybook } from 'flows-extension/contract';
import type { RecipeStep } from '../../../../design/components/Recipe.tsx';
import type { PlaybookViewProps } from './PlaybookView.tsx';
import { emailCeiling, emailCost } from './rate.ts';

type Playbook = RouteOutput<typeof getPlaybook>['playbook'];
type Counts = Pick<NonNullable<Playbook['welcomeSummary']>, 'replied' | 'skipped' | 'stopped'>;

export function welcomeNumbers(t: T, locale: string, sent: number, counts: Counts) {
  if (sent === 0 && counts.skipped === 0 && counts.stopped === 0 && counts.replied === 0) {
    return t('app.playbook.numbers.none');
  }
  const fmt = new Intl.NumberFormat(locale);
  return t('app.playbook.numbers.stopped', {
    sent: fmt.format(sent),
    replied: fmt.format(counts.replied),
    skipped: fmt.format(counts.skipped),
    stopped: fmt.format(counts.stopped),
  });
}

interface Options {
  t: T;
  locale: string;
  balance: { text: string; cents: number | undefined };
  steps: RecipeStep[];
  addMoney?: (() => void) | undefined;
  owner?: string | undefined;
  connect: () => void;
  openReply: (thread: string) => void;
}

export function signUpOverlap(
  t: T,
  locale: string,
  others: readonly string[],
  firstWeek: number,
  limit: number,
) {
  const names = others.map((key) => `“${t(`app.starters.ready.${key}.name`)}”`);
  return t(firstWeek > limit ? 'app.playbook.overlap.over' : 'app.playbook.overlap', {
    names: formatList(locale, names),
    count: names.length,
    n: firstWeek,
    limit,
  });
}

function before(p: Playbook, o: Options) {
  const { t, locale, steps, balance } = o;
  const series = p.welcome;
  if (!series) return {};
  const count = steps.filter((step) => step.body !== undefined).length;
  // Onboarding's days 1 and 4 overlap. The beta question comes after the first week.
  let days = 0;
  let firstWeek = 2;
  for (const step of steps) {
    if (step.id === 'wait-1') days += 2;
    if (step.id === 'wait-2') days += 5;
    if (step.body !== undefined && days <= 7) firstWeek += 1;
  }
  const overlap = signUpOverlap(
    t,
    locale,
    ['beta-feedback', 'onboarding'],
    firstWeek,
    series.limit,
  );
  return {
    turnOnHint: series.takeover
      ? t('app.playbook.hint.takeover', { flow: series.takeover })
      : t('app.welcome.hint'),
    series: {
      takeover: [series.takeover && t('app.welcome.takeover', { flow: series.takeover }), overlap]
        .filter(Boolean)
        .join(' '),
      cost:
        count > 0
          ? t('app.welcome.cost', { count, each: emailCost(locale, count), balance: balance.text })
          : undefined,
    },
  };
}

export function welcomeView(p: Playbook, o: Options): Partial<PlaybookViewProps> {
  const { t, locale, balance, steps } = o;
  const s = p.welcome;
  if (!s) return {};
  if (p.needsSignUps)
    return {
      need: {
        title: t('app.welcome.need.title'),
        body: t('app.welcome.product', { product: s.product }),
        action: t('app.welcome.need.action'),
        onAction: o.connect,
      },
    };
  const progress = s.progress;
  if (!progress) return before(p, o);
  const fmt = new Intl.NumberFormat(locale);
  const count = progress.next.length;
  const cost = emailCeiling(count);
  const next = count
    ? {
        title: t('app.welcome.next'),
        cost: t('app.welcome.nextCost', {
          count,
          cost: t('app.welcome.atMost', { cost: formatMoney(locale, cost, 'USD') }),
          balance: balance.text,
        }),
        rows: progress.next.map((row) => ({
          id: row.id,
          name: row.name,
          what: t(row.ifOpened ? 'app.welcome.ifOpened' : 'app.welcome.what', {
            n: fmt.format(row.number),
            time: new Intl.DateTimeFormat(locale, {
              weekday: 'short',
              hour: 'numeric',
              minute: '2-digit',
              timeZone: row.zone,
            }).format(new Date(row.at)),
          }),
          wait: row.quiet ? t('app.welcome.quiet') : undefined,
        })),
      }
    : undefined;
  const short =
    p.state === 'on' && count > 0 && balance.cents !== undefined && balance.cents < cost
      ? {
          title: t('app.welcome.short.title'),
          body: t('app.welcome.short.body', { balance: balance.text, count }),
          action: o.addMoney
            ? { label: t('app.welcome.short.action'), onPress: o.addMoney }
            : undefined,
          only: o.addMoney
            ? undefined
            : o.owner
              ? t('app.welcome.short.only', { name: o.owner })
              : t('app.welcome.short.owner'),
        }
      : undefined;
  const reply = progress.latest;
  const thread = reply?.thread;
  return {
    steps: steps.map((step) => {
      const email = progress.emails.find((item) => item.id === step.id);
      return email?.sent
        ? {
            ...step,
            detail: t('app.welcome.numbers', {
              sent: fmt.format(email.sent),
              opened: fmt.format(email.opened),
            }),
          }
        : step;
    }),
    numbers: {
      line: welcomeNumbers(t, locale, p.counts.sent, {
        replied: progress.replied,
        skipped: p.counts.skipped,
        stopped: progress.neverOpened.length,
      }),
      spent: p.counts.sent
        ? t('app.playbook.numbers.spent', { spent: emailCost(locale, p.counts.sent) })
        : t('app.playbook.numbers.free'),
      faces: progress.next.map((row) => row.name),
    },
    series: {
      takeover: s.takenOver ? t('app.welcome.tookOver', { flow: s.takenOver }) : undefined,
      next,
      short,
      told:
        reply && thread
          ? {
              text: t('app.home.playbook.replied', { name: reply.name }),
              action: t('app.welcome.openReply'),
              onPress: () => o.openReply(thread),
            }
          : undefined,
      counted: [
        ...(progress.neverOpened.length
          ? [t('app.welcome.neverOpened', { names: formatList(locale, progress.neverOpened) })]
          : []),
        ...(progress.notAgreed ? [t('app.welcome.notAgreed', { n: progress.notAgreed })] : []),
      ],
    },
  };
}
