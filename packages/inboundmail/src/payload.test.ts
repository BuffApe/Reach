// @vitest-environment node
import type { InboundMail } from '@buffcore/modules/notifications';
import { describe, expect, it } from 'vitest';
import { MAX_FILES, type Parsed, payloadOf } from './payload.ts';

const arrived = (more: Partial<InboundMail> = {}): InboundMail =>
  ({
    service: 'post',
    envelopeTo: ['hello@maya.example'],
    messageId: '<m1@example.com>',
    verdicts: {},
    receivedAt: new Date('2026-11-22T10:00:00Z'),
    raw: undefined as never,
    ...more,
  }) as InboundMail;

const parsed = (more: Partial<Parsed> = {}): Parsed => ({
  from: 'dana@example.com',
  subject: 'Hello',
  text: 'Can we talk?',
  html: null,
  attachments: [],
  ...more,
});

describe('what channels is asked to place', () => {
  it('carries the envelope, the sender and the words, and no checks the provider did not give', () => {
    expect(payloadOf(arrived(), parsed())).toEqual({
      envelopeTo: ['hello@maya.example'],
      from: 'dana@example.com',
      subject: 'Hello',
      body: 'Can we talk?',
      checks: {},
    });
  });

  it("keeps the provider's verdicts, and only a failed one counts", () => {
    const got = payloadOf(arrived({ verdicts: { spam: 'fail', virus: 'unknown' } }), parsed());
    expect(got?.checks).toEqual({ spam: true });
    expect(payloadOf(arrived({ verdicts: { virus: 'fail' } }), parsed())?.checks).toEqual({
      virus: true,
    });
    expect(
      payloadOf(arrived({ verdicts: { spam: 'pass', virus: 'pass' } }), parsed())?.checks,
    ).toEqual({});
  });

  it('takes the reply headers from what BuffCore read, so the thread is found its way', () => {
    const got = payloadOf(
      arrived({ inReplyTo: '<sent@maya.example>', references: ['<a@x>', '<sent@maya.example>'] }),
      parsed(),
    );
    expect(got).toMatchObject({
      inReplyTo: '<sent@maya.example>',
      references: ['<a@x>', '<sent@maya.example>'],
    });
  });

  it('lists what a person attached, leaves out the pictures inside the mail, and names the unnamed', () => {
    const got = payloadOf(
      arrived(),
      parsed({
        html: '<p>Hi</p>',
        attachments: [
          { name: 'Deck.pdf', type: 'application/pdf', inline: false, bytes: 248_000 },
          { name: 'logo.png', type: 'image/png', inline: true, bytes: 900 },
          { name: null, type: 'text/plain', inline: false, bytes: 12 },
        ],
      }),
    );
    expect(got?.html).toBe('<p>Hi</p>');
    expect(got?.files).toEqual([
      { name: 'Deck.pdf', type: 'application/pdf', bytes: 248_000 },
      { name: 'file-2', type: 'text/plain', bytes: 12 },
    ]);
  });

  it('lists no more attachments than channels reads', () => {
    const many = Array.from({ length: MAX_FILES + 5 }, (_, i) => ({
      name: `f${i}.txt`,
      type: 'text/plain',
      inline: false,
      bytes: 1,
    }));
    expect(payloadOf(arrived(), parsed({ attachments: many }))?.files).toHaveLength(MAX_FILES);
  });

  it('places nothing from a mail with no sender', () => {
    expect(payloadOf(arrived(), parsed({ from: null }))).toBeNull();
  });
});
