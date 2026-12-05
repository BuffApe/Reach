/**
 * C-139's sample data: who each address on her domain is, so the name its mail carries comes from
 * her lines (`lines.ts`) and not a list of its own; the address a self-hosted server's email
 * service sends from; where her mail goes from while a new email service asks for its records
 * again; and the host's mail settings as the console reads them. None of it is a table: sender
 * names come from the lines and the team, and the host's settings live on the server. Made up.
 */
import type { EmailService } from './domain-records.ts';
import { own, sharedDomain } from './lines.ts';
import { maya, workspace } from './maya.ts';
import { samHue } from './send-as.ts';
import { sam } from './team.ts';

/** An address on her domain: a person's own, with their name and face hue, or the team's shared. */
export interface Addressee {
  /** The part before the @; the part after it is her domain. */
  local: string;
  person?: { name: string; hue: number };
}

/**
 * The lines that come with her domain, in their order (hello@, support@, then hers), and Sam's own
 * once he is on the team (J10). Every address on the page comes from here.
 */
export function linesOf(withSam = false): Addressee[] {
  const lines: Addressee[] = own.map((l) =>
    l.id === 'maya'
      ? { local: l.local, person: { name: maya.name, hue: maya.hue } }
      : { local: l.local },
  );
  return withSam ? [...lines, { local: 'sam', person: { name: sam.name, hue: samHue } }] : lines;
}

/** The address her mail goes from once her domain is ready: its first line, the shared hello@. */
export const FROM_LOCAL = own[0]?.local ?? 'hello';

/** Each address on a domain as an inbox shows it: a person's with their face, a shared one the mark. */
export const fromOf = (domain: string, lines = linesOf()) =>
  lines.map((a) => ({
    address: `${a.local}@${domain}`,
    name: a.person?.name ?? workspace.name,
    ...(a.person ? { hue: a.person.hue } : { shared: true }),
  }));

/** The address a self-hosted server's email service sends from: every workspace's mail goes from it. */
export const serverAddress = 'reach@mail.mailhost.example';

/** Resend, a self-hosted server's email service: it sends only from its own address (C-139). */
export const resendProvider = 'Resend';

/**
 * Her domain as `channels_domain` keeps it, against the server's email service now: its records
 * came from the mail server, and the server moved to SES, so they are asked again. Until they are
 * found, her mail goes from her Reach address.
 */
export const movedDomain: { name: string; service: EmailService; server: EmailService } = {
  name: 'lumennotes.example',
  service: 'smtp',
  server: 'ses',
};

/** A server's mail settings, set where its host sets Reach's other settings, never in the console. */
export interface HostMail {
  /** "Sent with BuffApe Reach" under every email: on by default, and our cloud keeps it on. */
  footer: boolean;
  /** The domain shared addresses go from: required in production, where Reach won't start without it. */
  sharedDomain: string;
  /** Development's own placeholder, used when the host set none. */
  devDefault?: boolean;
}

/** Our cloud, development's default, and a self-hosted server. */
export const hostMail = {
  cloud: { footer: true, sharedDomain },
  development: { footer: true, sharedDomain: 'mail.reach.example', devDefault: true },
  selfHosted: { footer: false, sharedDomain: 'mail.mailhost.example' },
} satisfies Record<string, HostMail>;
