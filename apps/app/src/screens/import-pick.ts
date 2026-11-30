import { Platform } from 'react-native';

/** A file she chose: its name, and its text (a spreadsheet as CSV; an `.xlsx` file's first sheet is turned into the same). */
export interface Picked {
  name: string;
  text: string;
}

const XLSX_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const TEXT_TYPES = [
  'text/csv',
  'text/comma-separated-values',
  'text/plain',
  'text/tab-separated-values',
];

const isXlsx = (name: string) => name.toLowerCase().endsWith('.xlsx');

/**
 * The text of a file: an `.xlsx` file's first sheet as CSV, anything else as it is written. The
 * reader is loaded only when an `.xlsx` file is chosen, so the app starts without it.
 */
async function textOf(name: string, file: Blob): Promise<string> {
  if (!isXlsx(name)) return file.text();
  const { xlsxText } = await import('contacts-extension/xlsx');
  return xlsxText(file);
}

/** The browser's own file chooser. */
function pickOnWeb(): Promise<Picked | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = ['.csv', '.tsv', '.txt', '.xlsx', XLSX_TYPE, ...TEXT_TYPES].join(',');
    input.addEventListener('cancel', () => resolve(null));
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      resolve(file ? { name: file.name, text: await textOf(file.name, file) } : null);
    });
    input.click();
  });
}

/** The phone's file chooser: the file is copied where the app can read it, then read like any other. */
async function pickOnPhone(): Promise<Picked | null> {
  // Loaded when she taps, not at start: the phone's chooser is a native module the web never needs.
  const { getDocumentAsync } = await import('expo-document-picker');
  const chosen = await getDocumentAsync({
    type: [XLSX_TYPE, ...TEXT_TYPES],
    copyToCacheDirectory: true,
  });
  const asset = chosen.canceled ? undefined : chosen.assets[0];
  if (!asset) return null;
  return {
    name: asset.name,
    text: await textOf(asset.name, await (await fetch(asset.uri)).blob()),
  };
}

/**
 * Ask for a file and read it; none when she cancels. On the web this opens the browser's own file
 * chooser, on a phone the phone's. A `.csv` or text file is read as it is written; an `.xlsx` file
 * becomes the CSV of its first sheet (C-109), and one that cannot be read gives no text, which the
 * import refuses like an empty file.
 */
export const pickFile = (): Promise<Picked | null> =>
  Platform.OS === 'web' ? pickOnWeb() : pickOnPhone();
