import { useMe, useShell } from '@buffcore/app-shell';
import {
  getNotificationSettings,
  type QuietHours,
  updateNotificationSettings,
} from '@buffcore/contracts/notifications';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { Linking, Platform } from 'react-native';
import {
  getAlertSettings,
  setAlertSettings,
} from '../../../../packages/conversations/src/contract.ts';
import type { AlertsViewProps } from './AlertsView.tsx';
import { loadOf } from './topics.ts';

/** Quiet hours when she turns them on: nothing buzzes from 9 PM to 7 AM, in her own zone. */
const QUIET_FROM = '21:00';
const QUIET_TO = '07:00';

/** The milestone the screen names as its example: "100 confirmed". */
const MILESTONE = 100;

const zone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/**
 * Whether this phone lets Reach notify. A browser says when the person refused; a phone's setting is
 * theirs, and a buzz that can't arrive simply doesn't, so only a refusal is told.
 */
export function phoneState(): AlertsViewProps['phone'] {
  const notification = (globalThis as { Notification?: { permission?: string } }).Notification;
  return notification?.permission === 'denied' ? 'blocked' : 'allowed';
}

/** Opens the phone's own settings, where notifications are allowed; a browser has none to open. */
function openPhoneSettings() {
  if (Platform.OS === 'web') return;
  void Linking.openSettings().catch(() => undefined);
}

/**
 * Alerts (C-024, `/more/settings/alerts`): what buzzes her own phone. Which kinds, and all at once,
 * are `conversations`' (each member chooses theirs); her quiet hours are BuffCore's notification
 * settings, in her own time zone, and hold a buzz until they end. Her own address is the one she was
 * given (C-113), when she has one.
 */
export function useAlerts(): Omit<AlertsViewProps, 'onBack'> {
  const { api } = useShell();
  const t = useT();
  const { locale } = useLocale();
  const me = useMe();
  const alerts = useRoute(api, getAlertSettings, {});
  const quiet = useRoute(api, getNotificationSettings, {});
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const change = useAction(api, setAlertSettings);
  const keep = useAction(api, updateNotificationSettings);

  const hours = quiet.data?.quietHours ?? null;
  const own = (lines.data?.items ?? []).find(
    (line) => line.personal && line.ownerId === me.user.id,
  );
  /** What BuffCore keeps besides the quiet hours stays as it is: the kinds she turned off there. */
  const off = Object.fromEntries(
    (quiet.data?.kinds ?? [])
      .filter((kind) => kind.off.length > 0)
      .map((kind) => [kind.key, kind.off]),
  );
  const settle = { onSuccess: () => void alerts.refetch() };
  /** Quiet hours as she set them, with the one change; her zone is the phone's until she has some. */
  const putQuiet = (next: Partial<QuietHours> | null) => {
    if (keep.isPending) return;
    const quietHours = next && {
      from: hours?.from ?? QUIET_FROM,
      to: hours?.to ?? QUIET_TO,
      timeZone: hours?.timeZone ?? zone(),
      ...next,
    };
    keep.mutate({ body: { off, quietHours } }, { onSuccess: () => void quiet.refetch() });
  };

  return {
    kinds: alerts.data?.kinds ?? [],
    none: alerts.data?.none ?? false,
    phone: phoneState(),
    quiet: { on: hours !== null, from: hours?.from ?? QUIET_FROM, to: hours?.to ?? QUIET_TO },
    address: own?.address ?? t('app.alerts.ownAddress'),
    milestone: new Intl.NumberFormat(locale).format(MILESTONE),
    load: loadOf(
      alerts.isPending || quiet.isPending,
      alerts.isError || quiet.isError || change.isError || keep.isError,
    ),
    onRetry: () => {
      change.reset();
      keep.reset();
      void alerts.refetch();
      void quiet.refetch();
    },
    onKind: (id, on) => {
      if (!change.isPending) change.mutate({ body: { kinds: [{ id, on }] } }, settle);
    },
    onAll: (on) => {
      if (!change.isPending) change.mutate({ body: { none: !on } }, settle);
    },
    onQuiet: (on) => putQuiet(on ? {} : null),
    onQuietFrom: (from) => putQuiet({ from }),
    onQuietTo: (to) => putQuiet({ to }),
    onAllow: openPhoneSettings,
  };
}
