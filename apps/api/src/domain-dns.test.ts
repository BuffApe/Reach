// @vitest-environment node
import { resolveCname, resolveMx, resolveTxt } from 'node:dns/promises';
import { beforeEach, expect, it, vi } from 'vitest';
import { domainDns } from './domain-dns.ts';

vi.mock('node:dns/promises', () => ({
  resolveCname: vi.fn(),
  resolveMx: vi.fn(),
  resolveTxt: vi.fn(),
}));

const domain = 'buffape.example';
const txt = { type: 'TXT', purpose: 'policy', name: `_dmarc.${domain}`, position: 0 } as const;

beforeEach(() => vi.resetAllMocks());

it('joins the chunks of each TXT record and preserves separate records', async () => {
  vi.mocked(resolveTxt).mockResolvedValue([['v=DMARC1; ', 'p=reject'], ['other record']]);
  await expect(domainDns.lookup(domain, txt)).resolves.toEqual([
    'v=DMARC1; p=reject',
    'other record',
  ]);
  expect(resolveTxt).toHaveBeenCalledWith(txt.name);
});

it('formats each MX record as its priority and exchange', async () => {
  vi.mocked(resolveMx).mockResolvedValue([
    { priority: 10, exchange: 'mail.buffape.example' },
    { priority: 20, exchange: 'backup.buffape.example' },
  ]);
  await expect(
    domainDns.lookup(domain, { type: 'MX', purpose: 'receive', name: domain, position: 0 }),
  ).resolves.toEqual(['10 mail.buffape.example', '20 backup.buffape.example']);
  expect(resolveMx).toHaveBeenCalledWith(domain);
});

it('returns the CNAME targets as the resolver gave them', async () => {
  const name = `first._domainkey.${domain}`;
  vi.mocked(resolveCname).mockResolvedValue(['first.dkim.example']);
  await expect(
    domainDns.lookup(domain, { type: 'CNAME', purpose: 'sign', name, position: 0 }),
  ).resolves.toEqual(['first.dkim.example']);
  expect(resolveCname).toHaveBeenCalledWith(name);
});

it.each(['ENODATA', 'ENOTFOUND'])('returns no records for %s', async (code) => {
  vi.mocked(resolveTxt).mockRejectedValue(Object.assign(new Error('No record'), { code }));
  await expect(domainDns.lookup(domain, txt)).resolves.toEqual([]);
});

it('rethrows a resolver outage so the job can retry', async () => {
  const error = Object.assign(new Error('Resolver unavailable'), { code: 'ETIMEOUT' });
  vi.mocked(resolveTxt).mockRejectedValue(error);
  await expect(domainDns.lookup(domain, txt)).rejects.toBe(error);
});
