import { describe, expect, it } from 'vitest';
import { hostMailOf } from './host-mail.ts';

describe('the host’s mail settings (C-139)', () => {
  it('refuses to start production without its shared domain, in a plain sentence', () => {
    expect(() => hostMailOf({}, true)).toThrow(
      'Reach needs its shared domain to start: set REACH_SHARED_DOMAIN to the domain shared addresses send from, such as mail.example.com.',
    );
    expect(() => hostMailOf({ REACH_SHARED_DOMAIN: '  ' }, true)).toThrow(/REACH_SHARED_DOMAIN/);
  });

  it('takes the host’s shared domain, and leaves development’s to Reach’s placeholder', () => {
    expect(hostMailOf({ REACH_SHARED_DOMAIN: ' Mail.MailHost.example ' }, true)).toEqual({
      footer: true,
      sharedDomain: 'mail.mailhost.example',
    });
    expect(hostMailOf({}, false)).toEqual({ footer: true, sharedDomain: undefined });
  });

  it('keeps "Sent with BuffApe Reach" on unless the host turns it off', () => {
    for (const off of ['off', 'false', '0', 'no', ' OFF ']) {
      expect(hostMailOf({ REACH_EMAIL_FOOTER: off }, false).footer).toBe(false);
    }
    for (const on of [undefined, 'on', 'true', '']) {
      expect(hostMailOf({ REACH_EMAIL_FOOTER: on }, false).footer).toBe(true);
    }
  });
});
