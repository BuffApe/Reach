import { getDocumentAsync } from 'expo-document-picker';
import { Platform } from 'react-native';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pickAnyFile } from './write-pick.ts';

// The phone's chooser is a test double: nothing real is opened.
vi.mock('expo-document-picker', () => ({ getDocumentAsync: vi.fn() }));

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
const phone = (assets: { name: string; size?: number }[] | null) =>
  vi
    .mocked(getDocumentAsync)
    .mockResolvedValue(
      (assets
        ? { canceled: false, assets }
        : { canceled: true, assets: null }) as unknown as Awaited<
        ReturnType<typeof getDocumentAsync>
      >,
    );

const was = Platform.OS;
afterEach(() => {
  vi.restoreAllMocks();
  Object.assign(Platform, { OS: was });
});

describe('choosing a file to send', () => {
  it('on the web: its name and size, of any kind of file; none when she cancels', async () => {
    chooser(chose([{ name: 'Deck.pdf', size: 3_000_000 }]));
    expect(await pickAnyFile()).toEqual({ name: 'Deck.pdf', bytes: 3_000_000 });
    vi.restoreAllMocks();
    chooser((input) => input.dispatchEvent(new Event('cancel')));
    expect(await pickAnyFile()).toBeNull();
    vi.restoreAllMocks();
    chooser(chose([]));
    expect(await pickAnyFile()).toBeNull();
    expect(getDocumentAsync).not.toHaveBeenCalled();
  });

  describe('on a phone', () => {
    beforeEach(() => {
      Object.assign(Platform, { OS: 'ios' });
    });

    it("opens the phone's chooser for any file and answers its name and size", async () => {
      phone([{ name: 'Notes.txt', size: 2000 }]);
      expect(await pickAnyFile()).toEqual({ name: 'Notes.txt', bytes: 2000 });
      expect(getDocumentAsync).toHaveBeenCalledWith({
        type: '*/*',
        copyToCacheDirectory: false,
      });
    });

    it('counts a file the phone gives no size for as nothing, and answers none when she closes it', async () => {
      phone([{ name: 'Unknown' }]);
      expect(await pickAnyFile()).toEqual({ name: 'Unknown', bytes: 0 });
      phone(null);
      expect(await pickAnyFile()).toBeNull();
    });
  });
});
