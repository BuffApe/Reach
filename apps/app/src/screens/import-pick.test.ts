import { getDocumentAsync } from 'expo-document-picker';
import { Platform } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickFile } from './import-pick.ts';

// The phone's chooser and the .xlsx reader are test doubles: nothing real is opened or read.
vi.mock('expo-document-picker', () => ({ getDocumentAsync: vi.fn() }));
vi.mock('contacts-extension/xlsx', () => ({
  xlsxText: async (file: { sheet?: string }) => file.sheet ?? '',
}));

/** What the browser's own chooser does when the input is opened: the doubles say what it answered. */
const chooser = (answer: (input: HTMLInputElement) => void) =>
  vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (
    this: HTMLInputElement,
  ) {
    answer(this);
  });
const chose = (files: object[]) => (input: HTMLInputElement) => {
  Object.defineProperty(input, 'files', { value: files });
  input.dispatchEvent(new Event('change'));
};

/** The phone says what she chose (or that she closed the chooser), and what its file holds. */
const phone = (assets: { name: string; uri: string }[] | null, holds: object = {}) => {
  vi.mocked(getDocumentAsync).mockResolvedValue(
    (assets ? { canceled: false, assets } : { canceled: true, assets: null }) as unknown as Awaited<
      ReturnType<typeof getDocumentAsync>
    >,
  );
  const fetched = vi.fn(async () => ({ blob: async () => holds }));
  vi.stubGlobal('fetch', fetched);
  return fetched;
};

const was = Platform.OS;
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Object.assign(Platform, { OS: was });
});

describe('choosing a file on the web', () => {
  it('reads the chosen file as text, and offers spreadsheets and text files', async () => {
    let accept = '';
    chooser((input) => {
      accept = input.accept;
      chose([{ name: 'beta-users.csv', text: async () => 'Email\na@example.com' }])(input);
    });
    expect(await pickFile()).toEqual({ name: 'beta-users.csv', text: 'Email\na@example.com' });
    expect(accept).toContain('.csv');
    expect(accept).toContain('.xlsx');
    expect(getDocumentAsync).not.toHaveBeenCalled();
  });

  it('turns an .xlsx file into the CSV of its first sheet', async () => {
    chooser(
      chose([{ name: 'Old List.XLSX', sheet: 'Email\nb@example.com', text: async () => 'PK' }]),
    );
    expect(await pickFile()).toEqual({ name: 'Old List.XLSX', text: 'Email\nb@example.com' });
  });

  it('answers none when she cancels, or closes the chooser with nothing chosen', async () => {
    chooser((input) => input.dispatchEvent(new Event('cancel')));
    expect(await pickFile()).toBeNull();
    vi.restoreAllMocks();
    chooser(chose([]));
    expect(await pickFile()).toBeNull();
  });
});

describe('choosing a file on a phone', () => {
  beforeEach(() => {
    Object.assign(Platform, { OS: 'ios' });
  });

  it("opens the phone's chooser for spreadsheets and reads a CSV as it is written", async () => {
    const click = chooser(() => {});
    const fetched = phone([{ name: 'people.csv', uri: 'file:///cache/people.csv' }], {
      text: async () => 'Email\na@example.com',
    });
    expect(await pickFile()).toEqual({ name: 'people.csv', text: 'Email\na@example.com' });
    expect(fetched).toHaveBeenCalledWith('file:///cache/people.csv');
    const asked = vi.mocked(getDocumentAsync).mock.calls[0]?.[0];
    expect(asked?.copyToCacheDirectory).toBe(true);
    expect(asked?.type).toContain('text/csv');
    expect(asked?.type).toContain(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(click).not.toHaveBeenCalled();
  });

  it('turns an .xlsx file into the CSV of its first sheet', async () => {
    phone([{ name: 'people.xlsx', uri: 'file:///cache/people.xlsx' }], {
      sheet: 'Email\nc@example.com',
    });
    expect(await pickFile()).toEqual({ name: 'people.xlsx', text: 'Email\nc@example.com' });
  });

  it('answers none when she closes the phone chooser or it hands back nothing', async () => {
    phone(null);
    expect(await pickFile()).toBeNull();
    phone([]);
    expect(await pickFile()).toBeNull();
  });
});
