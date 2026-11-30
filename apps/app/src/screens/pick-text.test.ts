import { FILE_LIMIT } from 'reach-extension/knows-page';
import { Platform } from 'react-native';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { canPickTextFile, pickTextFile } from './pick-text.ts';

/** What the browser's file chooser does when it opens: she picks `chosen`, or closes it (none). */
function chooser(chosen: { name: string; text: () => Promise<string> } | null) {
  return vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(function (
    this: HTMLInputElement,
  ) {
    if (!chosen) return this.dispatchEvent(new Event('cancel'));
    Object.defineProperty(this, 'files', { value: [chosen] });
    return this.dispatchEvent(new Event('change'));
  });
}
const file = (name: string, text: string) => ({ name, text: async () => text });

afterEach(() => vi.restoreAllMocks());

describe('choosing a text file', () => {
  it('opens a chooser for text files and answers its name and its words', async () => {
    const click = chooser(file('Pricing and plans.txt', '  Three plans.\n'));
    expect(await pickTextFile()).toEqual({ name: 'Pricing and plans.txt', text: 'Three plans.' });
    expect(click).toHaveBeenCalledOnce();
    const input = click.mock.contexts[0] as HTMLInputElement;
    expect(input.type).toBe('file');
    expect(input.accept).toContain('.txt');
  });

  it('answers nothing when she closes the chooser, or the file holds no words', async () => {
    chooser(null);
    expect(await pickTextFile()).toBeNull();
    vi.restoreAllMocks();
    chooser(file('empty.txt', '  \n '));
    expect(await pickTextFile()).toBeNull();
  });

  it('keeps only the first words of a file too long for one document', async () => {
    chooser(file('long.md', 'a'.repeat(FILE_LIMIT + 5)));
    expect((await pickTextFile())?.text).toHaveLength(FILE_LIMIT);
  });

  it('is there on the web, and not on the phone apps, which have no chooser yet', async () => {
    expect(canPickTextFile()).toBe(true);
    const click = chooser(file('a.txt', 'Words.'));
    const was = Platform.OS;
    Object.assign(Platform, { OS: 'ios' });
    try {
      expect(canPickTextFile()).toBe(false);
      expect(await pickTextFile()).toBeNull();
    } finally {
      Object.assign(Platform, { OS: was });
    }
    expect(click).not.toHaveBeenCalled();
  });
});
