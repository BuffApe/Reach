import { Linking, Platform, Share } from 'react-native';

/**
 * Copy text to the clipboard; false when this device has no clipboard to give (a phone's needs
 * `expo-clipboard`, which the app does not have yet), so the screen never says "Copied" for nothing.
 */
export async function copyText(text: string): Promise<boolean> {
  const clipboard = globalThis.navigator?.clipboard;
  if (!clipboard) return false;
  try {
    await clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Hand text to someone else: the share sheet of the phone or browser, else (a browser without one)
 * an email she can address. Closing the sheet is not an error.
 */
export async function shareText(text: string, subject: string): Promise<void> {
  try {
    if (Platform.OS === 'web' && !globalThis.navigator?.share) {
      await Linking.openURL(
        `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`,
      );
      return;
    }
    await Share.share({ title: subject, message: text });
  } catch {
    // She closed the sheet, or there is nothing on this device to share with.
  }
}
