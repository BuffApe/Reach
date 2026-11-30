import { Platform } from 'react-native';

/** A file she chose to send: its name and its size in bytes. Its bytes stay on her device for now. */
export interface PickedFile {
  name: string;
  bytes: number;
}

/** The browser's own file chooser. */
function pickOnWeb(): Promise<PickedFile | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      resolve(file ? { name: file.name, bytes: file.size } : null);
    });
    input.click();
  });
}

/** The phone's file chooser, any kind of file. */
async function pickOnPhone(): Promise<PickedFile | null> {
  // Loaded when she taps, not at start: the phone's chooser is a native module the web never needs.
  const { getDocumentAsync } = await import('expo-document-picker');
  const chosen = await getDocumentAsync({ type: '*/*', copyToCacheDirectory: false });
  const asset = chosen.canceled ? undefined : chosen.assets[0];
  return asset ? { name: asset.name, bytes: asset.size ?? 0 } : null;
}

/** Ask for a file to add to an email; none when she cancels. */
export const pickAnyFile = (): Promise<PickedFile | null> =>
  Platform.OS === 'web' ? pickOnWeb() : pickOnPhone();
