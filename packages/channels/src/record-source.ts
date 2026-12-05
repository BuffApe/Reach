import type { Ctx } from '@buffcore/server';
import {
  type EmailService,
  RECORD_PURPOSES,
  type RecordPurpose,
  type RecordType,
} from './vocabulary.ts';

/** One record the email service asks a domain to add. `value` is null when it is her provider's own. */
export interface ServiceRecord {
  purpose: RecordPurpose;
  type: RecordType;
  name: string;
  value: string | null;
}

/**
 * What the email service says of a domain, in the shape BuffCore's `DomainStatus` has: `verified`
 * when it will send as the domain, and which part it still misses (`dkim` is the signing records,
 * `mailFrom` the bounce address's two).
 */
export interface Verdict {
  status: 'pending' | 'verified' | 'failed';
  missing: ('dkim' | 'mailFrom')[];
}

/**
 * A service that sends only from its own address (Resend, or a mail server, C-139): its name as the
 * domain screen says it ("Resend", or the mail server's host) and that address, when they are known.
 */
export interface ServerSender {
  name: string | null;
  address: string | null;
}

/**
 * Where a domain's records come from (C-097): the email service in use. Amazon SES sets the domain up
 * and hands over its records and its verdict; Resend and a mail server by SMTP know none, so they give
 * only the two every provider needs, have no verdict of their own, and send from their own address
 * (`sender`), never hers (C-139).
 */
export interface RecordSource {
  service: EmailService;
  /** Set for a service that sends only from its own address: what the domain screen says of it. */
  sender?: ServerSender;
  /** Set the domain up for this workspace and give its records, in the order to show them. Asking again is safe. */
  records(ctx: Ctx, accountId: string, domain: string): Promise<ServiceRecord[]>;
  /** What the service says of the domain now; left out, or null, when it cannot say. */
  check?(ctx: Ctx, accountId: string, domain: string): Promise<Verdict | null>;
  /**
   * The record that brings mail to Reach at a host, the domain or a subdomain of it (C-101): an MX
   * to where the service receives. Left out by a service that does not receive, whose domain keeps
   * its mail where it is.
   */
  receive?(ctx: Ctx, accountId: string, host: string): Promise<ServiceRecord>;
}

/** The part of a verdict each purpose answers to; the policy record is Reach's own, not the service's. */
export const PART_OF = { sign: 'dkim', bounces: 'mailFrom', allowed: 'mailFrom' } as const;

/** The sender policy: her provider's own, so Reach only looks that one is there. */
export const spfRecord = (domain: string): ServiceRecord => ({
  purpose: 'allowed',
  type: 'TXT',
  name: domain,
  value: null,
});

/** What to do with mail that fails its checks: watch for now, kill nothing. Reach's, for every service. */
export const dmarcRecord = (domain: string): ServiceRecord => ({
  purpose: 'policy',
  type: 'TXT',
  name: `_dmarc.${domain}`,
  value: 'v=DMARC1; p=none;',
});

/** A mail server by SMTP: no records of its own to give, so the two every provider needs. */
export const smtpSource: RecordSource = {
  service: 'smtp',
  records: async (_ctx, _accountId, domain) => [spfRecord(domain), dmarcRecord(domain)],
};

/**
 * Resend or a mail server, as the server has it set up (C-139): the same two records, and what it
 * sends from, its name and its own address.
 */
export const serverSource = (
  service: Exclude<EmailService, 'ses'>,
  sender: ServerSender,
): RecordSource => ({ ...smtpSource, service, sender });

/** A record as BuffCore's `createDomainIdentity` returns it. */
export interface SesRecord {
  type: 'CNAME' | 'MX' | 'TXT';
  name: string;
  value: string;
}

const SES_PURPOSE = { CNAME: 'sign', MX: 'bounces', TXT: 'allowed' } as const;

/**
 * SES's records as Reach shows them: the DKIM CNAMEs sign, the MAIL FROM MX catches bounces and its
 * TXT is the sender policy, each in the order they are shown, then Reach's own DMARC.
 */
export function fromSes(domain: string, given: readonly SesRecord[]): ServiceRecord[] {
  const own = given.map(
    (r): ServiceRecord => ({
      purpose: SES_PURPOSE[r.type],
      type: r.type,
      name: r.name,
      value: r.value,
    }),
  );
  own.sort((a, b) => RECORD_PURPOSES.indexOf(a.purpose) - RECORD_PURPOSES.indexOf(b.purpose));
  return [...own, dmarcRecord(domain)];
}

/**
 * An email service with nobody behind it, for development and tests: it gives the six records SES
 * does (made up, never real) and says what `verdict` says, which a test sets. Nothing is asked of
 * AWS.
 */
export class FakeRecordSource implements RecordSource {
  readonly service = 'ses';
  verdict: Verdict = { status: 'verified', missing: [] };

  async records(_ctx: Ctx, _accountId: string, domain: string): Promise<ServiceRecord[]> {
    return fromSes(domain, [
      ...['a1sample', 'b2sample', 'c3sample'].map((selector) => ({
        type: 'CNAME' as const,
        name: `${selector}._domainkey.${domain}`,
        value: `${selector}.dkim.amazonses.com`,
      })),
      { type: 'TXT', name: `mail.${domain}`, value: 'v=spf1 include:amazonses.com ~all' },
      { type: 'MX', name: `mail.${domain}`, value: '10 feedback-smtp.us-east-1.amazonses.com' },
    ]);
  }

  async check(): Promise<Verdict> {
    return this.verdict;
  }

  /** Where Amazon SES receives in one region (made up here, as the rest). */
  async receive(_ctx: Ctx, _accountId: string, host: string): Promise<ServiceRecord> {
    return {
      purpose: 'receive',
      type: 'MX',
      name: host,
      value: '10 inbound-smtp.us-east-1.amazonaws.com',
    };
  }
}

/** Which source answers now, asked at each use: the email service that is on can change at any time. */
export type RecordSourceOf = (ctx: Ctx) => Promise<RecordSource> | RecordSource;

let source: RecordSourceOf = () => smtpSource;

/**
 * Use this source from now on, or this way of choosing one (C-139): the app picks it from the email
 * service that is on, so SES's own records come with SES and Resend's or a mail server's with them.
 */
export function setRecordSource(next: RecordSource | RecordSourceOf): void {
  source = typeof next === 'function' ? next : () => next;
}

/** The email service the records come from now. */
export const recordSourceInUse = async (ctx: Ctx): Promise<RecordSource> => source(ctx);
