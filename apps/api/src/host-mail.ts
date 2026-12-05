/** Development's shared domain when the host set none: a placeholder that never sends for real. */
export const DEV_SHARED_DOMAIN = 'mail.reach.example';

/** What the host sets for Reach's mail (C-139), read from its server's environment. */
export interface HostMail {
  /** "Sent with BuffApe Reach" under every email: on unless the host turns it off. */
  footer: boolean;
  /** The domain shared addresses send from until a workspace has its own (Q7). */
  sharedDomain: string | undefined;
}

const OFF = new Set(['off', 'false', '0', 'no']);

/**
 * The host's mail settings (C-139), from its environment: `REACH_SHARED_DOMAIN`, required in
 * production and staging, where Reach refuses to start without it, and `REACH_EMAIL_FOOTER`, which
 * `off` turns off (our cloud leaves it on). Development and tests may leave the domain unset: Reach
 * then uses its placeholder and the console says so.
 */
export function hostMailOf(env: Record<string, string | undefined>, production: boolean): HostMail {
  const sharedDomain = env.REACH_SHARED_DOMAIN?.trim().toLowerCase() || undefined;
  if (production && !sharedDomain) {
    throw new Error(
      'Reach needs its shared domain to start: set REACH_SHARED_DOMAIN to the domain shared addresses send from, such as mail.example.com.',
    );
  }
  const footer = !OFF.has(env.REACH_EMAIL_FOOTER?.trim().toLowerCase() ?? '');
  return { footer, sharedDomain };
}
