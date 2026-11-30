import { useShell } from '@buffcore/app-shell';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listDomains, listLines } from 'channels-extension/contract';
import { getForwarding, keepForwarding, testForwarding } from 'channels-extension/forward-contract';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { ForwardView } from '../../../screens/ForwardView.tsx';
import {
  isMailbox,
  POLL_MS,
  PROVIDERS,
  type ProviderId,
  providerOf,
  repliesKey,
} from '../../../screens/forward-data.ts';
import { copyText } from '../../../screens/share.ts';

/** How long "Copied" shows (the parts' toast time). */
const COPIED_MS = 5000;

/**
 * Keep using Gmail or Outlook (C-099, a task over Lines): she picks where her mail is now, types the
 * mailbox, and follows three steps in her own mailbox: open its forwarding settings, add her Reach
 * address, confirm (Gmail's code is caught here). A test email shows it works, and Keep makes it a
 * line. Nothing here asks for or keeps a password. Once kept, its mailbox and provider stay as they
 * were tested and only Close is left.
 */
export default function Forward() {
  const { api } = useShell();
  const t = useT();
  const [picked, setPicked] = useState<ProviderId | null>(null);
  const [typed, setTyped] = useState('');
  const [copied, setCopied] = useState(false);
  // "Copied" stays for the parts' toast time, then goes.
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  const asked = isMailbox(typed) ? typed.trim() : undefined;
  const state = useRoute(
    api,
    getForwarding,
    { query: asked ? { from: asked } : {} },
    {
      // While Gmail's code or the test email is on its way, ask again.
      refetchInterval: (query) => {
        const now = query.state.data?.forwarding;
        if (!now || now.kept || !asked || !picked) return false;
        const waiting = providerOf(picked)?.confirms ? !now.code : false;
        return waiting || now.test === 'missing' ? POLL_MS : false;
      },
    },
  );
  const domains = useRoute(api, listDomains, { query: { limit: 100 } });
  const test = useAction(api, testForwarding, [getForwarding.path]);
  const keep = useAction(api, keepForwarding, [getForwarding.path, listLines.path]);

  const now = state.data?.forwarding;
  const kept = now?.kept ?? null;
  // A kept line stays the mailbox and provider it was tested with.
  const provider = providerOf(kept?.provider ?? picked);
  const from = kept?.from ?? typed;

  const failed = state.isError || domains.isError || test.isError || keep.isError;
  const onRetry = () => {
    if (test.isError) test.reset();
    else if (keep.isError) keep.reset();
    else {
      void state.refetch();
      void domains.refetch();
    }
  };
  const close = () => (router.canGoBack() ? router.back() : router.replace('/more/lines'));
  const name = (id: string) => t(`app.forward.provider.${id}`);

  return (
    <ForwardView
      providers={PROVIDERS.map((p) => ({ id: p.id, label: name(p.id) }))}
      provider={
        provider
          ? {
              id: provider.id,
              label: name(provider.id),
              family: provider.family,
              confirms: provider.confirms,
              m365: provider.id === 'm365',
            }
          : undefined
      }
      from={from}
      reach={now?.reach ?? ''}
      code={now?.code ?? undefined}
      replies={t(repliesKey(from, domains.data?.items ?? []), { address: from.trim() })}
      test={now?.test ?? 'none'}
      kept={Boolean(kept)}
      copied={copied}
      load={state.isPending || domains.isPending ? 'loading' : failed ? 'error' : 'ready'}
      onClose={close}
      onRetry={onRetry}
      onProvider={(id) => setPicked(PROVIDERS.find((p) => p.id === id)?.id ?? null)}
      onFrom={setTyped}
      onSettings={provider?.settings ? () => void Linking.openURL(provider.settings) : undefined}
      onCopy={(text) => void copyText(text).then((done) => done && setCopied(true))}
      onTest={() => {
        if (test.isPending || !asked) return;
        test.mutate({ body: { from: asked } });
      }}
      onKeep={() => {
        if (keep.isPending || !asked || !provider) return;
        keep.mutate({ body: { from: asked, provider: provider.id } }, { onSuccess: close });
      }}
    />
  );
}
