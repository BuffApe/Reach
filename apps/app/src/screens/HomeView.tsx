import { formatList } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { AppFrame, Button, Page, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import { OwnerLine } from '../../../../design/components/OwnerLine.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import { AiOnToast } from './AiOffLine.tsx';
import type { DayPart } from './day-part.ts';
import { BriefAi, BriefMain, type HomeBriefProps } from './HomeBrief.tsx';
import { type HomePlaybook, HomePlaybookCard } from './HomePlaybookCard.tsx';
import { AddMoneyButton, footBalance, MoneyLead, moneyOf } from './home-money.tsx';
import { HomeHead, Notes, PausedLine } from './home-parts.tsx';
import { HomeStarters } from './home-starters.tsx';
import { NetBanner } from './NetBanner.tsx';
import { useSize } from './size.tsx';

/**
 * The one next step home offers; it grows as later changes land. `domain-server`: on a server that
 * sends only from its own address, where her mail goes from (C-144).
 */
export type NextStep =
  | 'website'
  | 'first-email'
  | 'people'
  | 'domain'
  | 'domain-again'
  | 'domain-server'
  | 'update';

export interface HomeViewProps {
  name: string;
  /** Who is signed in, for her face beside the greeting: her full name ("MT") and her hue. */
  me?: { name: string; hue?: number };
  /** Today, for the line over the greeting ("Wednesday, November 18"), formatted with `Intl` by the route. */
  today: string;
  /** What is left to spend, formatted with `Intl` by the route. */
  balance: string;
  /** Which steps are done, from what exists. */
  siteRead: boolean;
  emailSent: boolean;
  /** How many people are in; zero when nobody is. Formatted by the view with `Intl`. */
  peopleCount?: number;
  /**
   * Her own address: connected, skipped for now, or not yet; or `server`, on a server that sends only
   * from its own address (C-144), where Reach sends to everyone from it and never says "only you".
   */
  domain?: 'none' | 'ready' | 'skipped' | 'server';
  /** How many domains are connected ("domains connected" for two); one when left out. */
  domains?: number;
  /** A domain needs a fix: the done line never says it is connected. */
  domainHeld?: boolean;
  /** `false` for anyone but the Owner: the setup is hers, so the done line isn't theirs to read. */
  owner?: boolean;
  /** A Watcher, with no step to take (C-087): who takes them, said once in the step's place. */
  ownerLine?: { owner: FacePerson; words: string };
  /** The one next step; none when nothing is left that works yet (a step appears when it works). */
  next: NextStep | null;
  /** The part of her day, by her zone's hour, for the greeting (HOME-05); left out, "Hello". */
  part?: DayPart;
  offline?: boolean;
  /** Running low, or at zero: the balance line says so. Leave out when it is fine. */
  balanceLevel?: 'ok' | 'low' | 'zero';
  /** The balance line opens the balance. */
  onBalance: () => void;
  /** The Owner's way to add money (HOME-04): the card's one action at zero, a quiet one when low. */
  onAddMoney?: () => void;
  onNext: () => void;
  onPeople?: () => void;
  /** Sending is paused for bounces or complaints (C-016): one line, and a way to see why. */
  paused?: { title: string; action: string };
  onPaused?: () => void;
  /** Something about the whole workspace, said once (a team he is no longer on, C-126). */
  /** A team he is no longer on, led by the mark of the workspace he is in now (`mark`, its name). */
  notice?: { title: string; body: string; mark?: string };
  onNotice?: () => void;
  /** The workspace open, for someone in two: it leads the date's line (C-126). */
  workspaceName?: string;
  /** A playbook she turned on, with its numbers (C-033): its own card, which opens it. */
  playbook?: HomePlaybook;
  onPlaybook?: () => void;
  waitlist?: HomePlaybook;
  onWaitlist?: () => void;
  /** The morning brief (C-031): what needs her, what waits too long, what the AI did and cost. */
  brief?: HomeBriefProps;
  /** The two starter playbooks, on from the setup (C-082): one line, which opens them. */
  starters?: { line: string; off?: boolean; action?: string };
  onStarters?: () => void;
}

type T = ReturnType<typeof useT>;

/**
 * Home (C-005), in look C: the date and the greeting with her face, then white cards on the canvas.
 * The first holds the one next step with its action, what is done and what to know as quiet lines,
 * and the balance at its foot; the second, her people. On a tablet and a computer the cards sit side
 * by side; on a computer the balance stays at the rail's foot, said here only when it runs low.
 */
export function HomeView(p: HomeViewProps) {
  const t = useT();
  const { locale } = useLocale();
  const size = useSize();
  const people = p.peopleCount ?? 0;
  const count = new Intl.NumberFormat(locale).format(people);
  // Her people have their own card, with the way to them; the done line leaves them to it.
  const peopleCard =
    people > 0 && p.onPeople ? (
      <Card
        title={t('app.home.done.people', { count })}
        meta={t('app.home.seePeople')}
        onMeta={p.onPeople}
      >
        {null}
      </Card>
    ) : null;
  const cards = (
    <>
      {p.playbook ? <HomePlaybookCard playbook={p.playbook} onOpen={p.onPlaybook} /> : null}
      {p.waitlist ? <HomePlaybookCard playbook={p.waitlist} onOpen={p.onWaitlist} /> : null}
    </>
  );
  const done = doneOf(p, t, people > 0 && !peopleCard ? count : null);
  const next = (
    <NextCard
      p={p}
      done={done.length > 0 ? t('app.home.done', { list: formatList(locale, done) }) : undefined}
      balance={footBalance(p, size === 'desktop')}
    />
  );
  // The morning brief (C-031): its numbers and lists lead; what the AI did sits beside them.
  const brief = p.brief ? <BriefMain p={p.brief} /> : null;
  const briefAi = p.brief ? <BriefAi p={p.brief} /> : null;
  // A section's top screen has no bar: the date and the greeting are its head.
  return (
    <>
      <AppFrame banner={<NetBanner offline={p.offline} />}>
        <Page width={size === 'phone' ? 'reading' : 'full'} gap="space-3">
          {p.notice ? (
            // Said once, as a card on the canvas: a team he is no longer on (C-126).
            <Card
              icon="log-out"
              lead={p.notice.mark ? <Mark name={p.notice.mark} /> : undefined}
              title={p.notice.title}
              meta={t('app.workspaces.dropped.dismiss')}
              onMeta={p.onNotice}
            >
              <Text color="text-muted">{p.notice.body}</Text>
            </Card>
          ) : null}
          <HomeHead
            today={p.today}
            name={p.name}
            part={p.part}
            me={p.me}
            workspace={p.workspaceName}
          />
          {size === 'phone' ? (
            <>
              {brief}
              {briefAi}
              {next}
              {cards}
              {peopleCard}
            </>
          ) : (
            <View style={styles.columns}>
              {/* With a brief, it leads the main column and the next step moves beside it (C-031). */}
              <View style={styles.main}>{brief ?? next}</View>
              <View style={styles.side}>
                {briefAi}
                {brief ? next : null}
                {cards}
                {peopleCard}
              </View>
            </View>
          )}
        </Page>
      </AppFrame>
      {/* The AI just turned back on from the brief (HOME-11): said for a few seconds, with Undo. */}
      <AiOnToast show={p.brief?.backOn} onUndo={p.brief?.onOff} onDismiss={p.brief?.onToastGone} />
    </>
  );
}

/**
 * What is done, in the order she did it; her people only when `count` is given. The setup is the
 * Owner's, so anyone else reads none of it, and a domain that needs a fix is never said connected.
 */
function doneOf(p: HomeViewProps, t: T, count: string | null): string[] {
  if (p.owner === false) return [];
  const domain = p.domain === 'ready' && !p.domainHeld;
  return [
    p.siteRead ? t('app.home.done.site') : null,
    p.emailSent ? t('app.home.done.email') : null,
    count ? t('app.home.done.people', { count }) : null,
    domain ? t('app.home.done.domain', { count: p.domains ?? 1 }) : null,
  ].filter((x): x is string => x !== null);
}

/** The step's title, its line and its action's words; none when nothing is next. */
function stepOf(p: HomeViewProps, t: T) {
  if (p.next === 'website') {
    return {
      title: t('app.home.empty.title'),
      sub: t('app.home.empty.body'),
      action: t('app.home.empty.action'),
    };
  }
  if (!p.next) return null;
  // The button names the step's own action (HOME-03).
  return {
    title: t(`app.home.next.${p.next}`),
    sub: t(`app.home.next.${p.next}.sub`),
    action: t(`app.home.next.${p.next}.action`),
  };
}

/**
 * The next step as one white card: the step (or, while sending is paused, that line), the quiet
 * lines beside it, then its action with the balance at the end.
 */
function NextCard({ p, done, balance }: { p: HomeViewProps; done?: string; balance: ReactNode }) {
  const t = useT();
  const domain = p.domain ?? 'none';
  const step = p.paused ? null : stepOf(p, t);
  // At zero the money leads and Add money is the card's one action; the step waits as a quiet
  // line with no button, since nothing it makes could be sent (HOME-04).
  const zero = moneyOf(p) === 'zero';
  const action = zero ? (
    p.onAddMoney ? (
      <AddMoneyButton p={p} />
    ) : null
  ) : step ? (
    <Button size="md" onPress={p.onNext}>
      {step.action}
    </Button>
  ) : null;
  return (
    <Card>
      <MoneyLead p={p} />
      {p.paused ? (
        <PausedLine title={p.paused.title} action={p.paused.action} onPress={p.onPaused} />
      ) : step && zero ? (
        <Text variant="body-sm" color="text-muted">
          {step.title}
        </Text>
      ) : step ? (
        <View style={styles.step}>
          <Text variant="title">{step.title}</Text>
          <Text color="text-muted">{step.sub}</Text>
        </View>
      ) : p.ownerLine ? (
        <OwnerLine owner={p.ownerLine.owner}>{p.ownerLine.words}</OwnerLine>
      ) : null}
      <Notes
        done={done}
        note={
          p.emailSent &&
          domain !== 'ready' &&
          domain !== 'server' &&
          !p.domainHeld &&
          p.owner !== false
            ? t(domain === 'skipped' ? 'app.home.skipped' : 'app.home.onlyYou')
            : undefined
        }
      />
      {p.starters ? <HomeStarters {...p.starters} onPress={p.onStarters} /> : null}
      {action || balance ? (
        // The balance alone keeps its 44 px tap, reaching into the card's padding, so the card
        // doesn't end on an empty band under it.
        <View style={[styles.foot, action ? null : styles.footAlone]}>
          {action}
          {balance}
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  step: { gap: theme.space['space-1'] },
  foot: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.space['space-3'],
  },
  footAlone: { marginTop: -theme.space['space-2'], marginBottom: -theme.space['space-3'] },
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  main: { flex: 2, minWidth: 0 },
  side: { flex: 1, minWidth: 0, gap: theme.space['space-3'] },
}));
