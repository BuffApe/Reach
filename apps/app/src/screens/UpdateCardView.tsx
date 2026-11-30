import { useT } from '@buffcore/i18n/react';
import { AppFrame, Page } from '@buffcore/ui';
import type { FacePerson } from '../../../../design/components/Face.tsx';
import type { GateCheck } from '../../../../design/components/GateRow.tsx';
import { CardFoot } from './CardFoot.tsx';
import { CardMail } from './CardMail.tsx';
import { CardSummary } from './CardSummary.tsx';
import { NetBanner } from './NetBanner.tsx';
import { PageBar } from './PageBar.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { useSize } from './size.tsx';

/** Where the card stands: still to approve, or what became of it after. */
export type CardDelivery =
  | 'draft'
  | 'scheduled'
  | 'undone'
  | 'sending'
  | 'retrying'
  | 'held'
  | 'sent';

/** The numbers and times the card's sentences use, all formatted with `Intl` by the route. */
export interface CardFacts {
  agreed: string;
  total: string;
  skipped: string;
  balance: string;
  cost: string;
  /** What is left after it goes, and how much more it needs. */
  left: string;
  shortBy: string;
  minimum: string;
  /** The most of her people who may not have agreed for an update to go, as a share ("25%"). */
  share: string;
  /** The same rule the other way: how many in how many must have agreed ("3" in "4"). */
  need: string;
  per: string;
  /** When it starts and ends, in her time. */
  first: string;
  last: string;
  /** What the AI draft cost: charged when it was written, not in `cost`. */
  draftCost: string;
  /** When it went out, once it has. */
  sentAt: string;
  /** While it goes out: how many it has reached so far ("142"), when that is known. */
  reached?: string;
}

/** The email as it will arrive: who it is from, the layout, signature and footer. */
export interface CardEmail {
  from: string;
  layout: string;
  style: 'bold' | 'soft' | 'plain';
  logo: boolean;
  signature: string;
  /** Her postal address, or empty when it is missing. */
  address: string;
}

export interface UpdateCardViewProps {
  subject: string;
  draft: string;
  /** "287 people" and "13 held back: they haven't agreed". */
  people: string;
  /** The topic it is about ("Product updates"), under the count. */
  topic?: string;
  /** The first few people it goes to, by name: their faces lead the count. None when nobody gets it. */
  faces?: readonly FacePerson[];
  skipped?: string;
  /** "Skipped for too many emails this week", when some are. */
  fatigued?: string;
  /** "Tomorrow, 10:00 AM their time", "Right now", or when it went. */
  time: string;
  /** Formatted with `Intl`. */
  cost: string;
  checks: readonly GateCheck[];
  delivery: CardDelivery;
  facts?: CardFacts;
  email?: CardEmail;
  /** Show every line of the email at first. Left out, its first lines: who, when and the cost stay in view. */
  emailOpen?: boolean;
  /** Too many never agreed: it is not sent at all. */
  tooMany?: boolean;
  /** The balance does not cover the cost. */
  notEnough?: boolean;
  /** Reach cannot count the cost (no balance to take it from): `cost` says so, and no money is taken. */
  unmetered?: boolean;
  /** Sending is paused, by the bounce rule or by Reach's team (C-130). */
  paused?: boolean;
  pausedBy?: 'rule' | 'reach';
  /** Her marketing flows that wait while sending is paused, by name, formatted by the route. */
  waits?: string;
  /** She picked "Send now" instead of tomorrow. */
  now?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  /** "Send tomorrow" and "Send now": each is only offered when nothing blocks it. */
  onLater: () => void;
  onNow: () => void;
  onUndo: () => void;
  /** Only the Owner adds money (C-125): without it, a short balance says who does. */
  onTopUp?: () => void;
  /** Who adds money, when the person looking isn't the Owner: her first name. */
  topUpBy?: string;
  /** After a top-up, one tap and the held update goes. */
  onRelease: () => void;
  onResults: () => void;
  /** Each count opens the people behind it. */
  onRecipients?: () => void;
  onUnagreed?: () => void;
  onFatigued?: () => void;
  /** Asks the people who haven't agreed; changes the words or the time without undoing. */
  onAsk?: () => void;
  onEdit?: () => void;
  /** The rule's pause: the one place that says why, and resumes it. Reach's: Write to us. */
  onPaused?: () => void;
}

/**
 * The update's card (C-014, C-015, `/flows/send/[id]`), in look C: the email as it will arrive
 * first, then one white card of who (faces, the count, who is held back; each opens by name), when,
 * the checks (one line when all pass; one that needs a look or blocks is open with its fix) and
 * the cost, then a full-width Send with "You can undo until it goes." After she decides, the foot
 * says where it stands: scheduled, undone, sending, trying again while the provider is down (it
 * never sends twice), held for balance, sent. The foot stays in reach: a sheet's edge on a phone,
 * the foot of the centered column on a tablet or computer.
 */
export function UpdateCardView(p: UpdateCardViewProps) {
  const t = useT();
  const phone = useSize() === 'phone';
  if ((p.load ?? 'ready') !== 'ready') {
    return (
      <PageFrame
        title={t('app.card.title')}
        onBack={p.onBack}
        load={p.load}
        offline={p.offline}
        onRetry={p.onRetry}
      >
        {null}
      </PageFrame>
    );
  }
  // The facts are only words for the sentences, so they travel as plain parameters.
  const f: Record<string, string> | undefined = p.facts ? { ...p.facts } : undefined;
  const decided = p.delivery !== 'draft' && p.delivery !== 'undone';
  const checks = [...p.checks, ...blocks(p, t, f)];
  const blocked =
    Boolean(p.tooMany) || checks.some((c) => c.status === 'blocked' || c.status === 'held');
  return (
    <AppFrame
      // The update's task bar (look C): its name in the middle; this step's back to the draft at the start.
      topBar={
        <PageBar
          task
          title={t('app.card.title')}
          back={{ label: t('app.back'), onPress: p.onBack }}
        />
      }
      banner={<NetBanner offline={p.offline} />}
      actionBar={<CardFoot {...p} facts={f} blocked={blocked} sheet={phone} />}
    >
      {/* A phone's 16 px gutter, as look C's card has, so each row keeps one line (SEND-10). */}
      <Page width="narrow" gap="space-3" density={phone ? 'compact' : undefined}>
        <CardMail subject={p.subject} draft={p.draft} email={p.email} open={Boolean(p.emailOpen)} />
        <CardSummary
          {...p}
          money={moneyOf(p, t, f)}
          checks={decided ? undefined : checks}
          checksWords={{
            clear: t('app.card.checks.clear', { n: checks.length }),
            warning: t('design.gate.warning'),
            blocked: t('design.gate.blocked'),
            held: heldWord(p, t),
          }}
        />
      </Page>
    </AppFrame>
  );
}

type T = ReturnType<typeof useT>;

/**
 * What it waits on, said in the checks' head (SEND-12): Reach's team, her own resume, or the Owner's
 * money. Never a red "Fix this to send" for what she can't fix.
 */
function heldWord(p: UpdateCardViewProps, t: T): string | undefined {
  if (p.paused) return t(p.pausedBy === 'reach' ? 'app.card.waits.reach' : 'app.card.waits.resume');
  if (p.notEnough && !p.onTopUp && p.topUpBy) {
    return t('app.card.waits.money', { first: p.topUpBy });
  }
  return undefined;
}

/**
 * What stops it besides the checks, as checks of their own: sending paused, a short balance. A
 * pause and a balance only the Owner can fill wait (`held`); a short balance she can fill blocks.
 */
function blocks(p: UpdateCardViewProps, t: T, f: Record<string, string> | undefined): GateCheck[] {
  const found: GateCheck[] = [];
  if (p.paused) {
    // Reach's team paused it: their words, and only they resume it.
    const k = p.pausedBy === 'reach' ? 'app.card.pausedByReach' : 'app.card.paused';
    found.push({
      id: 'paused',
      label: t(`${k}.title`),
      status: 'held',
      detail: t(`${k}.short`, { flows: p.waits ?? '' }),
      fixLabel: t(`${k}.action`),
      onFix: p.onPaused,
    });
  }
  if (p.notEnough) {
    found.push({
      id: 'balance',
      label: t('app.card.balance'),
      status: p.onTopUp ? 'blocked' : 'held',
      detail:
        [
          f ? t('app.card.money.short', f) : undefined,
          p.topUpBy ? t('app.balance.ownerAdds', { first: p.topUpBy }) : undefined,
        ]
          .filter(Boolean)
          .join(' ') || undefined,
      fixLabel: p.onTopUp ? t('design.gate.topUp') : undefined,
      onFix: p.onTopUp,
    });
  }
  return found;
}

/**
 * The cost in words: one line, and the whole of it a tap away. A short balance is said once, in its
 * check; nobody gets it while too many haven't agreed, so nothing is taken; once sent, what was.
 */
function moneyOf(
  p: UpdateCardViewProps,
  t: T,
  f: Record<string, string> | undefined,
): { line: string; full?: string } | undefined {
  if (!f) return undefined;
  if (p.unmetered) return { line: t('app.card.money.unmetered') };
  if (p.delivery === 'sent') return { line: t('app.card.money.sent', f) };
  const line = t('app.card.money.balance', f);
  if (p.notEnough) return { line };
  return { line, full: t(p.tooMany ? 'app.card.money.none' : 'app.card.money.ok', f) };
}
