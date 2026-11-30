import { useMe, useShell } from '@buffcore/app-shell';
import { formatMoney } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listDomains, listLines, quote } from 'channels-extension/contract';
import { getConsent } from 'contacts-extension/contract';
import { getSite } from 'reach-extension/contract';
import { linesFor } from 'reach-extension/lines-page';
import type { ConsentViewProps } from './ConsentView.tsx';
import { dayTime } from './formats.ts';

/** The channels a person can be reached on in this release: email. Nothing pretends texts work. */
const shown = (group: { channel: string }) => group.channel === 'email';

/**
 * Who agreed (C-007): how many people stand at each answer on email, and the ask to the
 * people who haven't answered about email. The ask never goes to anyone who asked us to stop: who
 * that is, and when, is a tap away. It can only go once her emails come from her own address, and it
 * says what it would cost (the most it can take from the balance) before it does.
 */
export function useConsent(): Pick<
  ConsentViewProps,
  'groups' | 'waiting' | 'ask' | 'domainReady' | 'load' | 'onRetry'
> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const me = useMe();
  const consent = useRoute(api, getConsent, {});
  const site = useRoute(api, getSite, {});
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const domains = useRoute(api, listDomains, { query: { limit: 100 } });
  const waiting = consent.data?.ask.people ?? 0;
  const { note, rows } = linesFor(lines.data?.items ?? [], domains.data?.items ?? []);
  const sender = rows.find((row) => row.status === 'ready')?.line;
  const price = useRoute(
    api,
    quote,
    { query: { lineId: sender?.id ?? '', count: Math.max(waiting, 1) } },
    { enabled: note === 'ready' && Boolean(sender) && waiting > 0 },
  );
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  const skipped = consent.data?.ask.skipped ?? [];
  const failed = consent.isError || lines.isError || domains.isError;
  return {
    // Release 1 is email only: texts show once texting is on, with the Phone section (Q18).
    groups: (consent.data?.channels ?? []).filter(shown).map((group) => ({
      channel: t(`app.channel.${group.channel}`),
      counts: [
        { label: t('app.consent.agreed'), count: n(group.agreed) },
        { label: t('app.consent.notAgreed'), count: n(group.notAgreed) },
        { label: t('app.consent.stopped'), count: n(group.stopped) },
        { label: t('app.consent.unknown'), count: n(group.unknown) },
      ],
    })),
    waiting,
    ask: {
      draft: t('app.consent.ask.draft', {
        name: me.user.name.split(' ')[0] ?? me.user.name,
        business: site.data?.profile?.businessName || me.user.name,
      }),
      people: t('app.consent.ask.people', { n: n(waiting) }),
      time: t('app.consent.ask.time'),
      // The most it can take: a part of a cent per email, and never less than a cent in all.
      cost: t('app.cost.atMostRow', {
        amount: formatMoney(locale, Math.ceil(price.data?.costCents ?? 0), 'USD'),
      }),
      button: t('app.consent.ask.button', { n: n(waiting) }),
      audience: {
        rule: t('app.ask.audience.consent'),
        counts: t('app.ask.audience.counts', { to: waiting, skipped: skipped.length }),
        skipped: skipped.map((who) =>
          t('app.flows.why', {
            name: who.name || t('app.people.unnamed'),
            why: t('app.flows.why.stopped', {
              date: dayTime(locale, who.at, Date.now()),
            }),
          }),
        ),
      },
    },
    domainReady: note === 'ready',
    load:
      consent.isPending || lines.isPending || domains.isPending
        ? 'loading'
        : failed
          ? 'error'
          : 'ready',
    onRetry: () => {
      void consent.refetch();
      void lines.refetch();
      void domains.refetch();
    },
  };
}
