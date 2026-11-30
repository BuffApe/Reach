import { formatMoney, type T } from '@buffcore/i18n';
import { emailCeiling } from './rate.ts';
import type { WaitlistLetSheet, WaitlistPartsProps } from './WaitlistParts.tsx';
import {
  inviteUntil,
  type WorkspaceWaitlist,
  waitlistDay,
  waitlistMilestone,
} from './waitlist-words.ts';

interface Actions {
  owner: boolean;
  ownerName?: string | undefined;
  online: boolean;
  preview: boolean;
  copied?: 'link' | 'embed' | undefined;
  onPreview: (open: boolean) => void;
  onCopy: (what: 'link' | 'embed', text: string) => void;
  byFriends: boolean;
  onAddMoney: () => void;
  onPause: () => void;
  reward?: WaitlistPartsProps['rewardSheet'];
  onReward: () => void;
  letIn?:
    | {
        value: string;
        onChange: (value: string) => void;
        pending: boolean;
        error?: string | undefined;
        onClose: () => void;
        onSend: (count: number) => void;
      }
    | undefined;
}

function letSheet(
  t: T,
  locale: string,
  list: WorkspaceWaitlist,
  a: Actions,
): WaitlistLetSheet | undefined {
  const sheet = a.letIn;
  if (!sheet) return;
  const fmt = new Intl.NumberFormat(locale);
  const money = (cents: number) => formatMoney(locale, cents, 'USD');
  const n = /^\d+$/.test(sheet.value.trim()) ? Number(sheet.value) : 0;
  const max = list.waiting;
  const valid = Number.isSafeInteger(n) && n > 0 && n <= max;
  const cost = valid ? emailCeiling(n) : 0;
  const short = list.balanceCents !== null ? Math.max(0, cost - list.balanceCents) : 0;
  const shown = valid ? list.top.slice(0, Math.min(n, 3)).map((row) => row.email) : [];
  return {
    value: sheet.value,
    onChange: sheet.onChange,
    onClose: sheet.onClose,
    error:
      sheet.value.trim() && !valid
        ? t('app.waitlist.let.error', { n: fmt.format(max) })
        : undefined,
    who: shown,
    more:
      valid && n > shown.length ? t('app.waitlist.let.more', { n: n - shown.length }) : undefined,
    summary: valid
      ? t('app.waitlist.let.summary', {
          n,
          day: waitlistDay(locale, inviteUntil()),
          cost: t('app.waitlist.let.cost', { cost: money(cost) }),
        })
      : undefined,
    invite: {
      ...list.invite,
      from: list.line ? t('app.waitlist.let.inviteFrom', { line: list.line }) : '',
    },
    short:
      sheet.error ??
      (list.paused
        ? t('app.waitlist.let.paused')
        : short
          ? t('app.waitlist.let.short', { short: money(short) })
          : !list.line
            ? t('app.waitlist.let.noLine')
            : list.sendingInvites
              ? t('app.waitlist.let.sending')
              : undefined),
    button:
      short && !list.paused
        ? t('app.waitlist.let.addMoney')
        : t('app.waitlist.let.send', { n: valid ? n : 0 }),
    disabled:
      !a.online || !valid || list.paused || !list.line || list.sendingInvites || sheet.pending,
    onSend: short ? a.onAddMoney : () => sheet.onSend(n),
  };
}

function waitNote(t: T, list: WorkspaceWaitlist, a: Actions, fmt: Intl.NumberFormat) {
  if (list.paused)
    return {
      title: t('app.waitlist.paused.title'),
      body: t('app.waitlist.paused.body'),
      action: { label: t('app.waitlist.paused.action'), onPress: a.onPause },
    };
  if (list.balanceCents === 0 && list.confirmationsWaiting)
    return {
      title: t('app.waitlist.empty.title'),
      body: t('app.waitlist.empty.body', { n: fmt.format(list.confirmationsWaiting) }),
      action: a.owner
        ? { label: t('app.waitlist.empty.action'), onPress: a.onAddMoney }
        : undefined,
    };
  if (!list.line && list.confirmationsWaiting)
    return {
      title: t('app.waitlist.sender.title'),
      body: t('app.waitlist.sender.body'),
    };
  if (list.sendingInvites)
    return {
      title: t('app.waitlist.let.sending'),
      body: t('app.waitlist.let.sendingBody'),
    };
}

export function waitlistParts(
  t: T,
  locale: string,
  list: WorkspaceWaitlist,
  a: Actions,
): WaitlistPartsProps {
  const fmt = new Intl.NumberFormat(locale);
  const b = list.flagged;
  const embed = `<iframe src="${list.url}" title="${t('app.waitlist.home.name')}"></iframe>`;
  const last = list.lastInvite;
  return {
    page:
      list.state === 'ready'
        ? undefined
        : {
            link: list.url,
            embed,
            copied: a.copied,
            onCopy: (what) => a.onCopy(what, what === 'link' ? list.url : embed),
          },
    preview: {
      page: {
        ...list,
        moves: a.byFriends ? t('app.wlpage.moves.friends', { n: 5 }) : t('app.wlpage.moves.order'),
      },
      open: a.preview,
      onOpen: () => a.onPreview(true),
      onClose: () => a.onPreview(false),
    },
    reward: {
      text: list.reward || t('app.waitlist.reward.empty'),
      promised:
        list.promises
          .map((p) =>
            t('app.waitlist.reward.promised', { n: fmt.format(p.count), reward: p.reward }),
          )
          .join('\n') || undefined,
      onEdit: a.owner && a.online ? a.onReward : undefined,
    },
    line:
      list.confirmed || list.pending
        ? {
            confirmed: t('app.waitlist.line.confirmed', { n: fmt.format(list.confirmed) }),
            rows: [
              t('app.waitlist.line.unconfirmed', { n: fmt.format(list.pending) }),
              t('app.waitlist.line.back', {
                n: fmt.format(b.throwaway + b.device + b.burst),
                throwaway: fmt.format(b.throwaway),
                device: fmt.format(b.device),
                burst: fmt.format(b.burst),
              }),
            ],
            milestone: waitlistMilestone(t, locale, list.milestone),
            top: list.top.map((row) => ({
              id: row.id,
              place: t('app.waitlist.line.place', { n: fmt.format(row.place) }),
              email: row.email,
              friends: t('app.waitlist.line.friends', { n: row.friends }),
            })),
          }
        : undefined,
    only: a.owner
      ? undefined
      : a.ownerName
        ? t('app.waitlist.only', { name: a.ownerName })
        : t('app.waitlist.onlyOwner'),
    wait: waitNote(t, list, a, fmt),
    letIn:
      last && !list.sendingInvites
        ? t('app.waitlist.letDone', {
            n: fmt.format(last.count),
            day: waitlistDay(locale, last.until),
          })
        : undefined,
    rewardSheet: a.reward,
    letSheet: letSheet(t, locale, list, a),
  };
}
