import { useAccountId, useMe, useShell } from '@buffcore/app-shell';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import {
  addAddress,
  addDomain,
  checkDomain,
  listDomains,
  listLines,
} from 'channels-extension/contract';
import { splitMx } from 'channels-extension/mail-provider';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { type DomainState, DomainView } from '../../screens/DomainView.tsx';
import { copyText, shareText } from '../../screens/share.ts';
import { useReceive } from '../../screens/use-receive.ts';
import { writeDomainSkip } from '../../screens/workspace-choice.ts';

/**
 * Her own address (C-011, journey 1 step 6): she names her domain, Reach shows the records to add in
 * plain words, she asks it to check them, and hears "Done, your domain is ready." The domain it shows
 * is the one she just named, else the one still waiting, else the newest. When a check finds it ready
 * her first address on it (her first name) is added as an email line. "Not now" and Done go back to
 * More.
 */
export default function Domain() {
  const { api } = useShell();
  const accountId = useAccountId();
  const t = useT();
  const { domainId } = useLocalSearchParams<{ domainId?: string }>();
  const first = (useMe().user.name.split(' ')[0] ?? '').toLowerCase() || 'hello';
  const domains = useRoute(api, listDomains, domainId ? { query: { limit: 100 } } : {});
  const add = useAction(api, addDomain, [listDomains.path]);
  const check = useAction(api, checkDomain, [listDomains.path, listLines.path]);
  const address = useAction(api, addAddress, [listDomains.path]);
  const [name, setName] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);

  const items = domains.data?.items ?? [];
  const selected = openId ?? domainId;
  const current = selected
    ? items.find((d) => d.id === selected)
    : (items.find((d) => d.status !== 'ready') ?? items[0]);

  const state: DomainState = !current
    ? 'none'
    : check.isPending
      ? 'checking'
      : current.status === 'ready'
        ? 'ready'
        : current.status === 'wrong'
          ? 'wrong'
          : current.checkedAt
            ? 'waiting'
            : 'records';

  const onStart = () => {
    if (add.isPending || !name.trim()) return;
    add.mutate({ body: { name } }, { onSuccess: (answer) => setOpenId(answer.domain.id) });
  };
  const onCheck = () => {
    if (!current || check.isPending) return;
    check.mutate(
      { params: { id: current.id }, body: {} },
      {
        // Ready: her first address on it, so "your emails come from" is true. One already added is fine.
        onSuccess: ({ domain }) =>
          domain.status === 'ready' &&
          !current.lastReadyAt &&
          address.mutate({ params: { id: domain.id }, body: { name: first, purpose: 'founder' } }),
      },
    );
  };
  // Receiving mail here (C-101): checked with the records, so its card follows the same page.
  const receiving = useReceive(current);
  // A failed name goes back to the form with what she typed; a failed check is asked again.
  const failed = add.isError || check.isError || domains.isError || receiving.failed;
  const onRetry = () => {
    if (add.isError) add.reset();
    else if (check.isError) onCheck();
    else if (receiving.failed) receiving.retry();
    else void domains.refetch();
  };
  const close = () => router.replace(domainId ? '/more/lines' : '/more');
  const skip = () => {
    if (accountId) void writeDomainSkip(accountId).then(close);
    else close();
  };

  // The records are the email service's own (C-097). Several that sign share one step and one well.
  const records = current?.records ?? [];
  const purposeOf = (r: (typeof records)[number]) => t(`app.domain.purpose.${r.purpose}`);

  return (
    <DomainView
      state={state}
      name={current?.name ?? name}
      records={records.map((r) => {
        // An MX's priority shows apart from its host, which is all Copy takes.
        const mx = r.type === 'MX' && r.value ? splitMx(r.value) : null;
        return {
          id: r.id,
          purpose: purposeOf(r),
          type: r.type,
          name: r.name,
          value: mx ? mx.host : (r.value ?? undefined),
          ...(mx?.priority != null ? { priority: mx.priority } : {}),
          hint: r.value === null ? t('app.domain.spfHint') : undefined,
          found: r.state === 'ready',
        };
      })}
      wrongId={
        state === 'wrong'
          ? (current?.records.find((r) => r.state === 'wrong')?.id ??
            current?.records.find((r) => r.state !== 'ready')?.id)
          : undefined
      }
      // A mail server gives no records: the card says where to find them, and Reach looks for SPF
      // and DMARC only. It does not know the server's name, so it says "your mail provider".
      provider={current?.service === 'smtp' ? t('app.domain.providerName') : undefined}
      sender={`${first}@${current?.name ?? ''}`}
      load={domains.isPending ? 'loading' : failed || (domainId && !current) ? 'error' : 'ready'}
      onClose={close}
      onRetry={onRetry}
      onName={setName}
      onStart={onStart}
      onCheck={onCheck}
      onSkip={skip}
      onDone={close}
      // The copy button shows its own check: no toast covers the page (START-14).
      onCopy={copyText}
      onShare={(text) => void shareText(text, t('app.domain.title'))}
      receive={receiving.receive}
    />
  );
}
