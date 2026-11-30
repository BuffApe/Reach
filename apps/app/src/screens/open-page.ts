import { Linking, Platform } from 'react-native';

/**
 * Go to another site's own page, such as the payment provider's. On the web it is this tab, so the
 * provider's page can send her back to the same one; a phone opens its browser.
 */
export function openPage(url: string): void {
  const web = globalThis as { location?: { assign(address: string): void } };
  if (Platform.OS === 'web' && web.location) web.location.assign(url);
  else void Linking.openURL(url);
}
