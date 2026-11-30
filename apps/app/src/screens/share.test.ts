import { afterEach, describe, expect, it, vi } from 'vitest';
import { copyText, shareText } from './share.ts';

const rn = vi.hoisted(() => ({
  Platform: { OS: 'web' },
  Linking: { openURL: vi.fn() },
  Share: { share: vi.fn() },
}));
vi.mock('react-native', () => rn);

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  rn.Platform.OS = 'web';
  rn.Linking.openURL.mockReset();
  rn.Share.share.mockReset();
});

describe('copyText', () => {
  it('copies to the clipboard and says so', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    expect(await copyText('mail-verify=abc')).toBe(true);
    expect(writeText).toHaveBeenCalledWith('mail-verify=abc');
  });

  it('says it did not copy when the device has no clipboard, or refuses', async () => {
    vi.stubGlobal('navigator', {});
    expect(await copyText('x')).toBe(false);
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error()) },
    });
    expect(await copyText('x')).toBe(false);
  });
});

describe('shareText', () => {
  it('opens a share sheet where there is one', async () => {
    vi.stubGlobal('navigator', { share: vi.fn() });
    await shareText('the records', 'Your address');
    expect(rn.Share.share).toHaveBeenCalledWith({ title: 'Your address', message: 'the records' });
    expect(rn.Linking.openURL).not.toHaveBeenCalled();
  });

  it('uses the phone share sheet on a phone', async () => {
    rn.Platform.OS = 'ios';
    await shareText('the records', 'Your address');
    expect(rn.Share.share).toHaveBeenCalledOnce();
  });

  it('opens an email she can address when a browser has no share sheet', async () => {
    vi.stubGlobal('navigator', {});
    await shareText('a & b', 'Your address');
    expect(rn.Linking.openURL).toHaveBeenCalledWith(
      'mailto:?subject=Your%20address&body=a%20%26%20b',
    );
    expect(rn.Share.share).not.toHaveBeenCalled();
  });

  it('is quiet when she closes the sheet or there is nothing to share with', async () => {
    vi.stubGlobal('navigator', { share: vi.fn() });
    rn.Share.share.mockRejectedValue(new Error('closed'));
    await expect(shareText('x', 'y')).resolves.toBeUndefined();
    vi.stubGlobal('navigator', {});
    rn.Linking.openURL.mockRejectedValue(new Error('no mail'));
    await expect(shareText('x', 'y')).resolves.toBeUndefined();
  });
});
