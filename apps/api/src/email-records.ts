import {
  checkMemberDomainIdentity,
  createMemberDomainIdentity,
} from '@buffcore/modules/notifications';
import { emailMode, serviceConfig } from '@buffcore/modules/ops';
import type { Ctx } from '@buffcore/server';
import {
  FakeRecordSource,
  fromSes,
  type RecordSource,
  type RecordSourceOf,
  serverSource,
  smtpSource,
} from 'channels-extension/record-source';

/** The bounce address's first part at SES: `mail.her-domain`, as C-097 drew it. */
const MAIL_FROM = 'mail';

/** A field of the service that is on, as text, or null when it has none. */
async function fieldOf(ctx: Ctx, service: string, field: string): Promise<string | null> {
  const fields = await serviceConfig(ctx, service, [field]);
  const value = fields?.[field];
  return typeof value === 'string' && value.trim() ? value.trim() : null;
}

/** The address a service sends from: its `from`, which may be `Name <address>`. */
const bare = (from: string | null) => from?.match(/<([^>]+)>/)?.[1] ?? from;

/**
 * Amazon SES, through BuffCore's member domain identities (0.8.28): naming her domain sets it up for
 * her workspace and gives its records (three DKIM, the bounce address's MX and SPF), with Reach's
 * DMARC after them; a Check asks SES whether it is verified. The worker cannot ask (a member's own
 * act), so its daily look goes by DNS alone. Mail comes in where SES receives in its region.
 */
export const sesSource: RecordSource = {
  service: 'ses',
  async records(ctx, _accountId, domain) {
    const made = await createMemberDomainIdentity(ctx, domain, { mailFrom: MAIL_FROM });
    return fromSes(domain, made.records);
  },
  async check(ctx, _accountId, domain) {
    if (ctx.job) return null;
    return checkMemberDomainIdentity(ctx, domain);
  },
  async receive(ctx, _accountId, host) {
    const region = (await fieldOf(ctx, 'ses', 'region')) ?? 'us-east-1';
    return {
      purpose: 'receive',
      type: 'MX',
      name: host,
      value: `10 inbound-smtp.${region}.amazonaws.com`,
    };
  },
};

/**
 * The email service a domain's records come from (C-097), picked from the one that is on (C-139),
 * at each use, since the Owner can switch it in the console at any time. Amazon SES gives its own
 * records and sends as her; Resend and a mail server give the two every provider needs and send from
 * their own address, which the domain screen names. Development and tests, with no service on, use
 * the fake SES, which asks nothing of AWS. Production with none on keeps the mail server's.
 */
export function recordSourceFor(production: boolean): RecordSourceOf {
  const fake = new FakeRecordSource();
  return async (ctx) => {
    const mode = await emailMode(ctx);
    if (mode === 'ses') return sesSource;
    if (mode === 'resend') {
      return serverSource('resend', {
        name: 'Resend',
        address: bare(await fieldOf(ctx, 'resend', 'from')),
      });
    }
    if (mode === 'smtp') {
      return serverSource('smtp', {
        name: await fieldOf(ctx, 'smtp', 'host'),
        address: bare(await fieldOf(ctx, 'smtp', 'from')),
      });
    }
    return production ? smtpSource : fake;
  };
}
