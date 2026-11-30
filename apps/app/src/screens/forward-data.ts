import type { T } from '@buffcore/i18n';
import type { ForwardFamily } from './ForwardView.tsx';
import type { LineOwner } from './LineOwner.tsx';
import type { LineRow } from './LinesView.tsx';

/** The providers she can keep (C-099), with whose steps each follows. Nothing here is a login. */
export const PROVIDERS = [
  {
    id: 'gmail',
    family: 'google',
    settings: 'https://mail.google.com/mail/u/0/#settings/fwdandpop',
    confirms: true,
  },
  {
    id: 'workspace',
    family: 'google',
    settings: 'https://mail.google.com/mail/u/0/#settings/fwdandpop',
    confirms: true,
  },
  {
    id: 'outlook',
    family: 'microsoft',
    settings: 'https://outlook.live.com/mail/0/options/mail/forwarding',
    confirms: false,
  },
  {
    id: 'm365',
    family: 'microsoft',
    settings: 'https://outlook.office.com/mail/options/mail/forwarding',
    confirms: false,
  },
  { id: 'other', family: 'other', settings: undefined, confirms: false },
] as const satisfies readonly {
  id: string;
  family: ForwardFamily;
  settings: string | undefined;
  confirms: boolean;
}[];

export type ProviderId = (typeof PROVIDERS)[number]['id'];

export const providerOf = (id: string | null | undefined) => PROVIDERS.find((p) => p.id === id);

/** What reads as an email address: when a mailbox is asked about, and what the test goes to. */
export const isMailbox = (text: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text.trim());

/** How long to wait before asking again while Gmail's code or the test email is still on its way. */
export const POLL_MS = 5000;

/** The line her mailbox forwards into: it keeps its provider and mailbox, and opens the steps again. */
interface ForwardedLine {
  id: string;
  forwardedFrom: string | null;
  forwardedVia: string | null;
}

export const forwardedLineOf = <L extends ForwardedLine>(lines: readonly L[]) =>
  lines.find((line) => line.forwardedFrom && line.forwardedVia);

/** The row Lines shows for the forwarded line: her mailbox, from where, and whose it is. */
export function forwardedRow(line: ForwardedLine, t: T, owner: LineOwner): LineRow {
  return {
    id: line.id,
    address: line.forwardedFrom ?? '',
    purpose: t('app.lines.forwardedFrom', {
      provider: t(`app.forward.provider.${line.forwardedVia ?? 'other'}`),
    }),
    status: 'ready',
    owner,
  };
}

/**
 * How her replies go out (C-097): as her own address when it is on her verified domain, else from her
 * Reach address with her name, and the customer's next reply comes straight to Reach.
 */
export function repliesKey(from: string, domains: readonly { name: string; status: string }[]) {
  const address = from.trim().toLowerCase();
  const own = domains.some((d) => d.status === 'ready' && address.endsWith(`@${d.name}`));
  return own ? 'app.forward.replies.own' : 'app.forward.replies.reach';
}
