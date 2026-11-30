import { FakeRecordSource, smtpSource } from 'channels-extension/record-source';
import { describe, expect, it } from 'vitest';
import { recordSourceFor } from './email-records.ts';

describe('where a domain’s records come from (C-097)', () => {
  it('is the fake SES outside production, so nothing asks AWS', () => {
    expect(recordSourceFor(false)).toBeInstanceOf(FakeRecordSource);
  });

  it('is the mail server’s in production, until SES’s own is plugged in', () => {
    expect(recordSourceFor(true)).toBe(smtpSource);
  });
});
