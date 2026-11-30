import { resolveCname, resolveMx, resolveTxt } from 'node:dns/promises';
import type { Dns } from 'channels-extension/dns';

/** The host's DNS resolver. Missing records are observations; resolver outages are retryable. */
export const domainDns: Dns = {
  async lookup(_domain, { type, name }) {
    try {
      if (type === 'TXT') return (await resolveTxt(name)).map((chunks) => chunks.join(''));
      if (type === 'MX') {
        return (await resolveMx(name)).map(({ priority, exchange }) => `${priority} ${exchange}`);
      }
      return await resolveCname(name);
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code === 'ENODATA' || code === 'ENOTFOUND') return [];
      throw error;
    }
  },
};
