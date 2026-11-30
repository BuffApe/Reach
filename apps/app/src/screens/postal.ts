import { useMe, useShell } from '@buffcore/app-shell';
import { useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { getPostalAddress, setPostalAddress } from 'flows-extension/contract';
import { useState } from 'react';
import type { PostalViewProps } from './PostalView.tsx';
import { loadOf } from './topics.ts';

/**
 * Her postal address (C-063, `/more/settings/postal-address`): asked once, with the reason, and kept
 * for the footer of every email. What she types stays hers until she saves; saved, the screen says so.
 * No flow is built yet, so what waits for it is told in general.
 */
export function usePostal(): Pick<
  PostalViewProps,
  | 'address'
  | 'saved'
  | 'business'
  | 'signature'
  | 'waits'
  | 'load'
  | 'onRetry'
  | 'onAddress'
  | 'onSave'
> {
  const t = useT();
  const { api } = useShell();
  const me = useMe();
  const read = useRoute(api, getPostalAddress, {});
  const save = useAction(api, setPostalAddress);
  /** What she typed since it was last saved; none until she types. */
  const [typed, setTyped] = useState<string | null>(null);
  const kept = read.data?.address ?? null;
  const address = typed ?? kept ?? '';
  const first = me.user.name.split(' ')[0] ?? me.user.name;
  return {
    address,
    saved: typed === null && kept !== null,
    business: me.user.name,
    signature: first,
    waits: t('app.postal.waits.flows'),
    load: loadOf(read.isPending, read.isError || save.isError),
    onRetry: () => {
      save.reset();
      void read.refetch();
    },
    onAddress: setTyped,
    onSave: () => {
      if (typed === null || typed.trim() === '' || save.isPending) return;
      save.mutate(
        { body: { address: typed } },
        {
          onSuccess: () => {
            setTyped(null);
            void read.refetch();
          },
        },
      );
    },
  };
}
