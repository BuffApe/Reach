// @vitest-environment node
// Which email service a domain's records come from, chosen at each use (C-139).
import type { Ctx } from '@buffcore/server';
import { describe, expect, it } from 'vitest';
import {
  FakeRecordSource,
  recordSourceInUse,
  serverSource,
  setRecordSource,
  smtpSource,
} from './record-source.ts';

const ctx = {} as Ctx;

describe('the record source', () => {
  it('is a mail server until the app says which service is on, then asks at each use', async () => {
    expect(await recordSourceInUse(ctx)).toBe(smtpSource);
    const fake = new FakeRecordSource();
    setRecordSource(fake);
    expect(await recordSourceInUse(ctx)).toBe(fake);
    let on: 'ses' | 'resend' = 'ses';
    const resend = serverSource('resend', { name: 'Resend', address: null });
    setRecordSource(() => (on === 'ses' ? fake : resend));
    expect(await recordSourceInUse(ctx)).toBe(fake);
    on = 'resend';
    expect(await recordSourceInUse(ctx)).toBe(resend);
  });

  it('gives Resend or a mail server the two records every provider needs, and what it sends from', async () => {
    const resend = serverSource('resend', { name: 'Resend', address: 'reach@send.example' });
    expect(resend.service).toBe('resend');
    expect(resend.sender).toEqual({ name: 'Resend', address: 'reach@send.example' });
    expect(resend.check).toBeUndefined();
    const records = await resend.records(ctx, 'a', 'example.com');
    expect(records.map((r) => r.purpose)).toEqual(['allowed', 'policy']);
  });
});
