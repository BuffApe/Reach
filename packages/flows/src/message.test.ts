// What a message must carry, and what it is for the law (C-061). Made-up words only.
import { describe, expect, it } from 'vitest';
import { kindOf, loopbackAllowed, type Message, missing } from './message.ts';

const LINK = 'https://example.com/u/abc123';
const message = (over: Partial<Message> = {}): Message => ({
  channel: 'email',
  transactional: false,
  body: `News from us. Unsubscribe: ${LINK}`,
  unsubscribeLink: LINK,
  ...over,
});

describe('what a message is', () => {
  it('is marketing unless its flow marks it transactional', () => {
    expect(kindOf(message())).toEqual({ kind: 'marketing', disguised: false });
    expect(kindOf(message({ transactional: true, contentType: 'receipt' }))).toEqual({
      kind: 'transactional',
      disguised: false,
    });
    // A flow that says nothing of its content is taken at its word.
    expect(kindOf(message({ transactional: true }))).toEqual({
      kind: 'transactional',
      disguised: false,
    });
  });

  it('treats a transactional message about marketing as marketing in disguise', () => {
    for (const contentType of ['newsletter', 'offer', 'promotion', 'update', 'win-back'] as const) {
      expect(kindOf(message({ transactional: true, contentType }))).toEqual({
        kind: 'marketing',
        disguised: true,
      });
    }
    // Not marked transactional: a newsletter is just marketing, not in disguise.
    expect(kindOf(message({ contentType: 'newsletter' })).disguised).toBe(false);
  });
});

describe('the unsubscribe link and the STOP line', () => {
  it('wants an email to carry its unsubscribe link in its words', () => {
    expect(missing(message(), 'marketing')).toBeNull();
    expect(missing(message({ unsubscribeLink: undefined }), 'marketing')).toBe('noUnsubscribe');
    expect(missing(message({ body: 'News from us.' }), 'marketing')).toBe('noUnsubscribe');
  });

  it('wants a link a person can follow, so https only', () => {
    const http = 'http://example.com/u/abc123';
    expect(missing(message({ unsubscribeLink: http, body: `Bye ${http}` }), 'marketing')).toBe(
      'noUnsubscribe',
    );
    expect(
      missing(message({ unsubscribeLink: 'not a link', body: 'not a link' }), 'marketing'),
    ).toBe('noUnsubscribe');
  });

  it('takes the app’s own http address on this machine in development and tests only (C-139)', () => {
    for (const local of [
      'http://localhost:4701/u/abc123',
      'http://127.0.0.1:4701/u/abc123',
      'http://[::1]:4701/u/abc123',
    ]) {
      const mail = message({ unsubscribeLink: local, body: `Bye ${local}` });
      expect(missing(mail, 'marketing', true)).toBeNull();
      expect(missing(mail, 'marketing')).toBe('noUnsubscribe');
    }
    // Another machine's http address is never a link a person can follow.
    const far = 'http://example.com/u/abc123';
    expect(missing(message({ unsubscribeLink: far, body: `Bye ${far}` }), 'marketing', true)).toBe(
      'noUnsubscribe',
    );
    expect(loopbackAllowed({ APE_ENV: 'development' })).toBe(true);
    expect(loopbackAllowed({ APE_ENV: 'test' })).toBe(true);
    for (const env of ['staging', 'production', undefined]) {
      expect(loopbackAllowed({ APE_ENV: env })).toBe(false);
    }
  });

  it('wants a text to say how to stop', () => {
    const text = (body: string) => message({ channel: 'text', unsubscribeLink: undefined, body });
    expect(missing(text('Sale today. Reply STOP to opt out.'), 'marketing')).toBeNull();
    expect(missing(text('Sale today. text stop to end'), 'marketing')).toBeNull();
    expect(missing(text('Sale today.'), 'marketing')).toBe('noStop');
    // The word alone, with no way to use it, is not a line that says how to stop.
    expect(missing(text('Do not stop now. Sale today.'), 'marketing')).toBe('noStop');
  });

  it('asks nothing of a transactional message', () => {
    expect(
      missing(
        message({ body: 'Your code is 123456.', unsubscribeLink: undefined }),
        'transactional',
      ),
    ).toBeNull();
    expect(
      missing(message({ channel: 'text', body: 'Your code is 123456.' }), 'transactional'),
    ).toBeNull();
  });
});
