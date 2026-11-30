import { Linking, Platform } from 'react-native';

/**
 * Open a link from an email (C-112), never in this tab: on the web a new one that can't reach back
 * (`noopener`) and doesn't say where it came from (`noreferrer`); a phone opens its browser.
 */
export function openLink(url: string): void {
  const web = globalThis as {
    open?: (address: string, target: string, features: string) => unknown;
  };
  if (Platform.OS === 'web' && web.open) web.open(url, '_blank', 'noopener,noreferrer');
  else void Linking.openURL(url);
}
