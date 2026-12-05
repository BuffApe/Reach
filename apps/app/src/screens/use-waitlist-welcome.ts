import { useShell } from '@buffcore/app-shell';
import type { RouteOutput } from '@buffcore/contracts';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { router } from 'expo-router';
import { getPostalAddress, listFlows } from 'flows-extension/contract';
import { getLook } from 'flows-extension/look-contract';
import { getWaitlist, turnOnWaitlistWelcome } from 'flows-extension/waitlist-contract';
import { getSite } from 'reach-extension/contract';
import { useState } from 'react';
import { emailFrame } from './look-frame.ts';
import { emailRate } from './rate.ts';
import type { WaitlistPartsProps } from './WaitlistParts.tsx';
import { welcomeLine } from './welcome-line.ts';

type Waitlist = RouteOutput<typeof getWaitlist>;
type Welcome = NonNullable<WaitlistPartsProps['welcome']>;

/**
 * Welcome them when they join (C-136), on the waitlist's page: what her welcome does in one line and its
 * one button. Before it is made, the button opens its sheet (the welcome as it arrives, who gets it and
 * what it costs), whose Turn it on makes it on in one step; once made, it opens its flow.
 */
export function useWaitlistWelcome(
  list: Waitlist | undefined,
  editable: boolean,
): Welcome | undefined {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const [open, setOpen] = useState(false);
  const shown = open && Boolean(list) && !list?.welcome;
  const look = useRoute(api, getLook, {}, { enabled: shown });
  const postal = useRoute(api, getPostalAddress, {}, { enabled: shown });
  const site = useRoute(api, getSite, {}, { enabled: shown });
  const turnOn = useAction(api, turnOnWaitlistWelcome, [getWaitlist.path, listFlows.path]);
  if (!list) return undefined;
  const made = list.welcome;
  const from = list.line ?? undefined;
  return {
    line: welcomeLine(t, locale, list),
    action: t(made ? 'app.waitlist.welcome.open' : 'app.waitlist.welcome.action'),
    onOpen: made ? () => router.push(`/flows/${made.flow}`) : () => setOpen(true),
    ...(shown
      ? {
          sheet: {
            email: {
              ...emailFrame(
                t,
                look.data,
                { address: from, ownerId: undefined },
                {
                  transactional: true,
                  postal: (postal.data?.address ?? '').split('\n').join(', '),
                  business: site.data?.profile?.businessName ?? list.business,
                },
              ),
              ...(from ? { from } : {}),
              subject: list.welcomeEmail.subject,
              body: list.welcomeEmail.body,
            },
            who: t('app.waitlist.welcome.who'),
            detail: t('app.waitlist.welcome.detail', { rate: emailRate(locale) }),
            disabled: !editable || turnOn.isPending,
            onTurnOn: () => {
              if (!editable || turnOn.isPending) return;
              turnOn.mutate({ body: {} }, { onSuccess: () => setOpen(false) });
            },
            onClose: () => setOpen(false),
          },
        }
      : {}),
  };
}
