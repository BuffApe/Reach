import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { router, useLocalSearchParams } from 'expo-router';
import { changeWaitlistVisit, joinWaitlist, openWaitlist } from 'flows-extension/waitlist-contract';
import { useState } from 'react';
import { Platform } from 'react-native';
import type { PublicState } from './public-page.ts';
import { copyText, shareText } from './share.ts';
import { useSize } from './size.tsx';
import { useOnline } from './use-workspaces.ts';
import type { WaitlistPageViewProps } from './WaitlistPageView.tsx';

type Page = RouteOutput<typeof openWaitlist>;
type Visit = 'confirm' | 'leave' | 'resend' | 'accept';
type Screen =
  | { kind: PublicState; onRetry: () => void; offline?: boolean }
  | { kind: 'page'; view: WaitlistPageViewProps };
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const picked = (s?: string) => (typeof s === 'string' && uuid.test(s) ? s : undefined);

function deviceId() {
  if (Platform.OS !== 'web') return undefined;
  try {
    const storage = globalThis.localStorage;
    const key = 'reach.waitlist.device';
    const saved = picked(storage.getItem(key) ?? undefined);
    if (saved) return saved;
    const id = globalThis.crypto.randomUUID();
    storage.setItem(key, id);
    return id;
  } catch {
    return undefined;
  }
}

export function useWaitlistVisitor(slug: string): Screen {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const online = useOnline();
  const phone = useSize() === 'phone';
  const params = useLocalSearchParams<{
    key?: string;
    ref?: string;
    invite?: string;
    leave?: string;
    again?: string;
  }>();
  const key = picked(params.key);
  const ref = picked(params.ref);
  const invite = picked(params.invite);
  const leave = picked(params.leave);
  const query = {
    ...(key ? { key } : {}),
    ...(ref ? { ref } : {}),
    ...(invite ? { invite } : {}),
    ...(leave ? { leave } : {}),
    ...(params.again === '1' ? { again: '1' as const } : {}),
  };
  const read = useRoute(
    api,
    openWaitlist,
    { params: { slug }, query },
    { enabled: slug.length > 0 },
  );
  const join = useAction(api, joinWaitlist);
  const visit = useAction(api, changeWaitlistVisit);
  const [email, setEmail] = useState('');
  const [first, setFirst] = useState('');
  const [company, setCompany] = useState('');
  const [answer, setAnswer] = useState<Page>();
  const [receipt, setReceipt] = useState<string>();
  const [bad, setBad] = useState(false);
  const [copied, setCopied] = useState(false);
  const [resent, setResent] = useState(false);
  const [again, setAgain] = useState(false);
  const retry = () => {
    join.reset();
    visit.reset();
    void read.refetch();
  };
  const page = answer ?? read.data;
  if (!page) {
    const unknown = !slug || (read.error as { status?: number } | null)?.status === 404;
    return {
      kind: unknown ? 'unknown' : read.isError || !online ? 'error' : 'loading',
      onRetry: retry,
      offline: !online,
    };
  }
  const fmt = new Intl.NumberFormat(locale);
  const { position } = page;
  const state =
    !again &&
    !answer &&
    ((params.key && !key) || (params.invite && !invite) || (params.leave && !leave))
      ? 'expired'
      : page.state;
  const busy = visit.isPending || join.isPending;
  const change = (token: string, action: Visit) => {
    if (!online || busy) return;
    visit.mutate(
      { params: { slug }, body: { key: token, action } },
      {
        onSuccess: (next) => {
          setAnswer(next);
          if (action === 'resend') setResent(true);
        },
      },
    );
  };
  return {
    kind: 'page',
    view: {
      ...page,
      state,
      // Their first name beside their email, which they may leave empty; their place greets them by it (C-136).
      firstName: position ? position.firstName : first,
      onFirstName: setFirst,
      email,
      onEmail: (s) => {
        setEmail(s);
        setBad(false);
      },
      honeypot: { value: company, onChange: setCompany },
      moves: page.moveByFriends
        ? t('app.wlpage.moves.friends', { n: 5 })
        : t('app.wlpage.moves.order'),
      onJoin: () => {
        if (!online || busy) return;
        const address = email.trim();
        if (!/^\S+@[^\s@]+\.[^\s@]+$/.test(address) || address.length > 320) {
          setBad(true);
          return;
        }
        const device = deviceId();
        join.mutate(
          {
            params: { slug },
            body: {
              email: address,
              ...(first.trim() ? { firstName: first.trim() } : {}),
              company,
              ...(ref ? { ref } : {}),
              ...(device ? { device } : {}),
            },
          },
          {
            onSuccess: (next) => {
              setAnswer({ ...page, state: next.state, position: null });
              setReceipt(next.receipt ?? undefined);
            },
            onError: (error) => {
              if ((error as { status?: number }).status === 400) {
                join.reset();
                setBad(true);
              }
            },
          },
        );
      },
      error: bad ? t('app.wlpage.bad') : undefined,
      queuedWording: true,
      place: position ? t('app.wlpage.place', { n: fmt.format(position.place) }) : undefined,
      placeLine: position
        ? position.moved > 0
          ? t('app.wlpage.placeMoved', { n: position.friends, places: fmt.format(position.moved) })
          : t('app.wlpage.placeCurrent')
        : undefined,
      link: position?.url,
      copied,
      onCopy: position
        ? () => {
            if (phone) void shareText(position.url, page.business);
            else void copyText(position.url).then(setCopied);
          }
        : undefined,
      onLeave: key ? () => change(key, 'leave') : undefined,
      onDecision:
        state === 'confirm' && key
          ? () => change(key, 'confirm')
          : state === 'invite' && invite
            ? () => change(invite, 'accept')
            : state === 'leave' && leave
              ? () => change(leave, 'leave')
              : undefined,
      onPlace: position ? () => setAnswer({ ...page, state: 'confirmed' }) : undefined,
      onAgain: () => {
        setAnswer(undefined);
        setEmail('');
        setFirst('');
        setReceipt(undefined);
        setResent(false);
        setAgain(true);
        router.replace({ pathname: '/join/[slug]', params: { slug } });
        void read.refetch();
      },
      onResend: receipt ? () => change(receipt, 'resend') : undefined,
      resent,
      busy,
      failed: join.isError,
      onRetry: retry,
      offline: !online,
      operationError: visit.isError ? t('app.wlpage.operationFailed') : undefined,
    },
  };
}
