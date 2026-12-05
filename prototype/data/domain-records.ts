/**
 * What the email service gives for her domain (C-097), in place of C-011's fixed three. In our
 * cloud SES hands over its records: three that sign her mail, two for the address bounces come back
 * to, and one that tells mail servers what to do with fakes. Resend and a mail server send only
 * from their own address, so her mail never goes from her domain and no record is asked for
 * (C-139). Made up, never real.
 */

/** The email service that sends her mail: SES in our cloud, or a self-hosted Reach's own. */
export type EmailService = 'ses' | 'resend' | 'smtp';

/** What a record does, in the words its row says; `receive` brings her mail in (C-101). */
export type RecordPurpose = 'sign' | 'bounces' | 'allowed' | 'policy' | 'receive';

export interface ServiceRecord {
  id: string;
  purpose: RecordPurpose;
  type: 'CNAME' | 'MX' | 'TXT';
  /** Written for `lumennotes.example`; the screen puts her own domain in its place. */
  name: string;
  /** Exactly what to paste. */
  value: string;
  /** An MX record's priority: most hosts ask for it in a field of its own, so it is apart. */
  priority?: number;
}

const DOMAIN = 'lumennotes.example';

const dmarc: ServiceRecord = {
  id: 'dmarc',
  purpose: 'policy',
  type: 'TXT',
  name: `_dmarc.${DOMAIN}`,
  value: 'v=DMARC1; p=none;',
};

/** SES's records for her domain, as it gives them when the domain is created there. */
export const sesRecords: readonly ServiceRecord[] = [
  ...(['a1sample', 'b2sample', 'c3sample'] as const).map(
    (key, i): ServiceRecord => ({
      id: `dkim${i + 1}`,
      purpose: 'sign',
      type: 'CNAME',
      name: `${key}._domainkey.${DOMAIN}`,
      value: `${key}.dkim.amazonses.com`,
    }),
  ),
  {
    id: 'bounce-mx',
    purpose: 'bounces',
    type: 'MX',
    name: `mail.${DOMAIN}`,
    value: 'feedback-smtp.us-east-1.amazonses.com',
    priority: 10,
  },
  {
    id: 'bounce-spf',
    purpose: 'allowed',
    type: 'TXT',
    name: `mail.${DOMAIN}`,
    value: 'v=spf1 include:amazonses.com ~all',
  },
  dmarc,
];

/** The self-hosted Reach's mail server, as its owner set it up. */
export const smtpProvider = 'smtp.mailhost.example';

/** The records for a service: only SES gives any (C-139). */
export const recordsFor = (s: EmailService): readonly ServiceRecord[] =>
  s === 'ses' ? sesRecords : [];

/** The record the slow domain gets wrong after an hour: signing's second. */
export const WRONG_RECORD = 'dkim2';
