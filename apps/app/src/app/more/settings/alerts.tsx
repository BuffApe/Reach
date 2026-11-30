import { router } from 'expo-router';
import { AlertsView } from '../../../screens/AlertsView.tsx';
import { useAlerts } from '../../../screens/alerts.ts';

/** Alerts (C-024): which events buzz her own phone, all at once, and quiet hours. */
export default function Alerts() {
  const view = useAlerts();
  return (
    <AlertsView
      {...view}
      onBack={() => (router.canGoBack() ? router.back() : router.replace('/more'))}
    />
  );
}
