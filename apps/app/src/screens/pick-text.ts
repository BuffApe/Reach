import { FILE_LIMIT } from 'reach-extension/knows-page';
import { Platform } from 'react-native';

export interface PickedText {
  name: string;
  text: string;
}

/**
 * Whether a file can be chosen here: on the web, with the browser's own chooser. The phone apps
 * have none yet (it needs a package the app does not have), so "Add a document" is not offered there.
 */
export const canPickTextFile = () => Platform.OS === 'web' && typeof document !== 'undefined';

/**
 * Let her choose a text file and read its words (C-030, "Add a document"). It answers null when
 * she changes her mind or the file holds no words, and keeps only the first `FILE_LIMIT`
 * characters of a longer one.
 */
export function pickTextFile(): Promise<PickedText | null> {
  if (!canPickTextFile()) return Promise.resolve(null);
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.txt,.md,.markdown,.csv,text/plain,text/markdown,text/csv';
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      const text = file ? (await file.text()).trim().slice(0, FILE_LIMIT) : '';
      resolve(file && text ? { name: file.name, text } : null);
    });
    input.click();
  });
}
