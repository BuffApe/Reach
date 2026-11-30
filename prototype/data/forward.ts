/**
 * Keep using Gmail or Outlook (C-099, Q16): her mailbox forwards new mail to her Reach address,
 * and no password is kept anywhere. Each provider's forwarding settings, whether it confirms with
 * a code sent to the Reach address (Gmail does), and the line she keeps. Made up, never real.
 */
import { shared, sharedDomain } from './lines.ts';

/** Her Reach address: where her mailbox forwards to, and where replies go from without her domain. */
export const reachAddress = `${shared.local}@${sharedDomain}`;

export type Provider = 'gmail' | 'workspace' | 'outlook' | 'm365' | 'other';

/** Whose steps a provider follows: Google's, Microsoft's, or a provider we don't know. */
export type Family = 'google' | 'microsoft' | 'other';

export interface ProviderInfo {
  id: Provider;
  family: Family;
  /** A link straight to its forwarding settings; a provider we don't know has none. */
  settings?: string;
  /** It sends a confirmation code to the Reach address before it forwards. */
  confirms: boolean;
}

export const providers: readonly ProviderInfo[] = [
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
  { id: 'other', family: 'other', confirms: false },
];

export const providerOf = (id: Provider | null) => providers.find((p) => p.id === id);

/** The line she keeps once the test comes back: forwarded from her Gmail. */
export const forwarded = {
  id: '01928c6e-7000-7000-8000-000000000501',
  /** The mailbox it comes from, shown only to her workspace. */
  from: 'maya.torres@gmail.example',
  provider: 'gmail' as Provider,
  /** The code Gmail's confirmation email carries, which Reach catches and shows. */
  code: '612845903',
};
