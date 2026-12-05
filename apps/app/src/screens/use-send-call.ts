import { useMe, useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { createEventSource, getEvents, revokeEventSource } from 'contacts-extension/contract';
import { getTemplate, listTemplates } from 'flows-extension/template-contract';
import { keyOf, variablesIn } from 'flows-extension/template-page';
import { getSite } from 'reach-extension/contract';
import { useState } from 'react';
import type { EventsViewProps } from './EventsView.tsx';
import { knownOf, type ProductEvent, previewEvent } from './product-data.ts';
import { emailRate } from './rate.ts';
import { callOf, SEND_PATH } from './send-call.ts';
import { copyText } from './share.ts';

/**
 * The call Sources shows beside the event to copy (C-137): a transactional template's, the one no flow
 * sends first (her product is what sends it), to the preview's person, with its variables as data.
 * None before she has a transactional template.
 */
export function useSourcesSend(
  list: readonly ProductEvent[],
  newKey: string | undefined,
): Pick<EventsViewProps, 'send' | 'sendCost'> {
  const { locale } = useLocale();
  const { api } = useShell();
  const site = useRoute(api, getSite, {});
  const templates = useRoute(api, listTemplates, {});
  const ours = (templates.data?.templates ?? []).filter(
    (one) => one.purpose === 'transactional' && one.channel === 'email',
  );
  const chosen = ours.find((one) => one.usedBy.length === 0) ?? ours[0];
  const read = useRoute(
    api,
    getTemplate,
    { params: { id: chosen?.id ?? '' } },
    { enabled: Boolean(chosen) },
  );
  const version = read.data?.versions.find((one) => one.n === read.data?.template.current);
  if (!chosen || !version) return {};
  const texts = [version.subject, version.body];
  const known = knownOf(previewEvent(list, texts), site.data?.profile?.businessName ?? '');
  const value = (name: string) => known.get(keyOf(name))?.value || version.fallbacks[name] || name;
  return {
    send: callOf(
      `${api.baseUrl}${SEND_PATH}`,
      {
        name: chosen.name,
        variables: variablesIn(...texts).map((name) => ({ name, value: value(name) })),
        to: { email: value('email'), name: value('full name') },
      },
      newKey,
    ),
    sendCost: emailRate(locale),
  };
}

/**
 * Her product's key, for a template's call (C-137): where the call posts, her whole key right after she
 * makes a new one (it is shown once; Reach keeps only its hash), and a new key, which stops the old one
 * first, as Sources makes it.
 */
export function useSendCall() {
  const t = useT();
  const { api } = useShell();
  const me = useMe();
  const site = useRoute(api, getSite, {});
  const stale = [getEvents.path];
  const create = useAction(api, createEventSource, stale);
  const revoke = useAction(api, revokeEventSource, stale);
  const [secret, setSecret] = useState<string>();
  const make = () =>
    create.mutate(
      {
        body: {
          name: t('app.events.sourceName', {
            business: site.data?.profile?.businessName || me.user.name,
          }),
        },
      },
      { onSuccess: (made) => setSecret(made.key) },
    );
  return {
    address: `${api.baseUrl}${SEND_PATH}`,
    newKey: secret,
    onCopy: (text: string) => void copyText(text),
    onNewKey: () => {
      if (revoke.isPending || create.isPending) return;
      revoke.mutate({}, { onSuccess: make });
    },
  };
}
