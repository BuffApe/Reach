import { errorText, useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { useFocusEffect } from 'expo-router';
import { getPlaybook, listPlaybooks } from 'flows-extension/contract';
import {
  getInvestorUpdate,
  getPlaybookUpdate,
  sendInvestorUpdate,
  startPlaybookUpdate,
} from 'flows-extension/once-contract';
import { listUpdates } from 'flows-extension/update-contract';
import { useCallback, useState } from 'react';
import { OnceView, type OnceViewProps } from './OnceView.tsx';
import { type Investor, investorProps, investorSheetProps } from './once-investor-data.ts';
import { type OnceGo, onceUpdateProps } from './once-update-data.ts';
import type { PlaybookWhen } from './PlaybookWhen.tsx';
import { type PlaybooksGo, useListRows } from './playbooks-list-data.ts';
import { loadOf } from './topics.ts';
import { useWorkspace } from './use-workspace.ts';
import { useOnline } from './use-workspaces.ts';

type Marketing = 'launch' | 'beta-feedback';
type Go = PlaybooksGo & OnceGo;

function useFrame(key: string, go: Go): OnceViewProps {
  const { api } = useShell();
  const t = useT();
  const detail = useRoute(api, getPlaybook, { params: { key } });
  const desk = useListRows(go, key);
  const online = useOnline();
  const { playbook } = detail.data ?? {};
  const row = [...desk.props.ready, ...desk.props.running].find((item) => item.id === key);
  return {
    name: playbook?.name ?? row?.name ?? t('app.playbooks.title'),
    line: playbook?.line ?? row?.line ?? '',
    who: playbook?.reach.who ?? '',
    words: playbook?.words ?? '',
    cost: '',
    gate: t('app.playbook.gateBody'),
    list: desk.props,
    load: loadOf(detail.isPending, detail.isError),
    offline: !online,
    onBack: go.onBack,
    onRetry: () => {
      void detail.refetch();
      desk.refetch();
    },
  };
}

export function MarketingPlaybook({
  playbook,
  go,
  when,
}: {
  playbook: Marketing;
  go: Go;
  when?: PlaybookWhen;
}) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const { role, isOwner } = useWorkspace();
  const frame = useFrame(playbook, go);
  const params = { key: playbook };
  const view = useRoute(api, getPlaybookUpdate, { params });
  const { refetch } = view;
  useFocusEffect(
    useCallback(() => {
      if (!frame.offline) void refetch();
    }, [frame.offline, refetch]),
  );
  const start = useAction(api, startPlaybookUpdate, [getPlaybookUpdate.path, listUpdates.path]);
  const startIt = () => {
    if (start.isPending || frame.offline || role === 'watcher') return;
    start.mutate(
      { params, body: {} },
      {
        onSuccess: (draft) => go.onUpdate(draft.id),
        onError: () => {
          void view.refetch();
        },
      },
    );
  };
  return (
    <OnceView
      {...frame}
      {...(view.data
        ? onceUpdateProps({
            t,
            locale,
            update: view.data,
            go,
            owner: isOwner,
            start: role === 'watcher' ? undefined : startIt,
          })
        : {})}
      when={when}
      error={start.error ? errorText(start.error, t) : undefined}
      load={
        view.isError || frame.load === 'error' ? 'error' : view.isPending ? 'loading' : frame.load
      }
      onRetry={() => {
        frame.onRetry?.();
        void view.refetch();
      }}
    />
  );
}

export function InvestorPlaybook({ go }: { go: Go }) {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const frame = useFrame('investor', go);
  const view = useRoute(api, getInvestorUpdate, {}, { refetchInterval: 15_000 });
  const send = useAction(api, sendInvestorUpdate, [getInvestorUpdate.path, listPlaybooks.path]);
  const [review, setReview] = useState<{ data: Investor; body: string }>();
  const close = () => {
    setReview(undefined);
    send.reset();
  };
  const { data } = view;
  const sheet = review
    ? investorSheetProps({
        t,
        locale,
        data: review.data,
        value: review.body,
        onChange: review.data.canSend ? (body) => setReview({ ...review, body }) : undefined,
        onSend:
          review.data.canSend && !frame.offline && !send.isPending
            ? () =>
                send.mutate(
                  { body: { key: review.data.key, body: review.body } },
                  {
                    onSuccess: close,
                    onError: () => {
                      void view.refetch();
                    },
                  },
                )
            : undefined,
        onClose: close,
        error: send.error ? errorText(send.error, t) : undefined,
      })
    : undefined;
  return (
    <OnceView
      {...frame}
      {...(data
        ? investorProps(t, locale, data, go, () => setReview({ data, body: data.body }))
        : {})}
      sheet={sheet}
      load={
        view.isError || frame.load === 'error' ? 'error' : view.isPending ? 'loading' : frame.load
      }
      onRetry={() => {
        frame.onRetry?.();
        void view.refetch();
      }}
    />
  );
}
