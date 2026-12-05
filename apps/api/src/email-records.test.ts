import {
  checkMemberDomainIdentity,
  createMemberDomainIdentity,
} from '@buffcore/modules/notifications';
import { emailMode, serviceConfig } from '@buffcore/modules/ops';
import type { Ctx } from '@buffcore/server';
import { FakeRecordSource, smtpSource } from 'channels-extension/record-source';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { recordSourceFor, sesSource } from './email-records.ts';

vi.mock('@buffcore/modules/ops', () => ({ emailMode: vi.fn(), serviceConfig: vi.fn() }));
vi.mock('@buffcore/modules/notifications', () => ({
  createMemberDomainIdentity: vi.fn(),
  checkMemberDomainIdentity: vi.fn(),
}));

const mode = vi.mocked(emailMode);
const fields = vi.mocked(serviceConfig);
const ctx = {} as Ctx;

describe('where a domain’s records come from: the email service that is on (C-097, C-139)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    fields.mockImplementation(async (_ctx, service, wanted) => {
      const all: Record<string, Record<string, string>> = {
        ses: { region: 'eu-west-1' },
        resend: { from: 'Reach <reach@mail.mailhost.example>' },
        smtp: { host: 'smtp.mailhost.example', from: 'reach@mail.mailhost.example' },
      };
      const one = all[service] ?? {};
      return Object.fromEntries((wanted ?? []).map((key) => [key, one[key] ?? '']));
    });
  });

  it('is Amazon SES’s own when SES is on, in production and out of it', async () => {
    mode.mockResolvedValue('ses');
    expect(await recordSourceFor(true)(ctx)).toBe(sesSource);
    expect(await recordSourceFor(false)(ctx)).toBe(sesSource);
  });

  it('names Resend and its address, which sends only from its own', async () => {
    mode.mockResolvedValue('resend');
    const source = await recordSourceFor(true)(ctx);
    expect(source).toMatchObject({
      service: 'resend',
      sender: { name: 'Resend', address: 'reach@mail.mailhost.example' },
    });
    expect(await source.records(ctx, 'a', 'her.example')).toEqual(
      await smtpSource.records(ctx, 'a', 'her.example'),
    );
  });

  it('names a mail server by its host and its address', async () => {
    mode.mockResolvedValue('smtp');
    expect(await recordSourceFor(true)(ctx)).toMatchObject({
      service: 'smtp',
      sender: { name: 'smtp.mailhost.example', address: 'reach@mail.mailhost.example' },
    });
  });

  it('is the fake SES with no service on outside production, and the mail server’s in it', async () => {
    mode.mockResolvedValue('files');
    expect(await recordSourceFor(false)(ctx)).toBeInstanceOf(FakeRecordSource);
    mode.mockResolvedValue('none');
    expect(await recordSourceFor(true)(ctx)).toBe(smtpSource);
  });

  describe('Amazon SES, through BuffCore’s member domain identities', () => {
    it('sets her domain up with its bounce address and shows its records, then Reach’s DMARC', async () => {
      vi.mocked(createMemberDomainIdentity).mockResolvedValue({
        domain: 'fernwood.co',
        records: [
          { type: 'CNAME', name: 'k1._domainkey.fernwood.co', value: 'k1.dkim.amazonses.com' },
          {
            type: 'MX',
            name: 'mail.fernwood.co',
            value: '10 feedback-smtp.eu-west-1.amazonses.com',
          },
          { type: 'TXT', name: 'mail.fernwood.co', value: 'v=spf1 include:amazonses.com ~all' },
        ],
      });
      const records = await sesSource.records(ctx, 'a', 'fernwood.co');
      expect(createMemberDomainIdentity).toHaveBeenCalledWith(ctx, 'fernwood.co', {
        mailFrom: 'mail',
      });
      expect(records.map((r) => [r.purpose, r.type])).toEqual([
        ['sign', 'CNAME'],
        ['bounces', 'MX'],
        ['allowed', 'TXT'],
        ['policy', 'TXT'],
      ]);
    });

    it('asks SES whether it is verified, except from the worker, which cannot ask', async () => {
      vi.mocked(checkMemberDomainIdentity).mockResolvedValue({ status: 'verified', missing: [] });
      expect(await sesSource.check?.(ctx, 'a', 'fernwood.co')).toEqual({
        status: 'verified',
        missing: [],
      });
      const job = { job: { name: 'channels.check_ready_domain', key: 'k' } } as unknown as Ctx;
      expect(await sesSource.check?.(job, 'a', 'fernwood.co')).toBeNull();
      expect(checkMemberDomainIdentity).toHaveBeenCalledTimes(1);
    });

    it('brings her mail in where SES receives in its region', async () => {
      expect(await sesSource.receive?.(ctx, 'a', 'help.fernwood.co')).toEqual({
        purpose: 'receive',
        type: 'MX',
        name: 'help.fernwood.co',
        value: '10 inbound-smtp.eu-west-1.amazonaws.com',
      });
    });
  });
});
