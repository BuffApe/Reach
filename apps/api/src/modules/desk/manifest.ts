import { defineModule } from '@buffcore/server';
import { seedBuffApe } from './buffape.ts';
import { seedDesk } from './seed.ts';

/**
 * Maya's desk as sample data (C-133): the `desk` seed scenario, nothing else. It lives in the app, not
 * in the reach package, because it needs every package at once (the people, the addresses, the mail, an
 * update, a playbook) and a package asks another only by key. `pnpm ape seed desk` loads it in
 * development and staging.
 */
export default defineModule({
  key: 'desk',
  description:
    "Sample data for development and staging. The desk scenario rehearses Lumen Notes. The buffape scenario rehearses BuffApe's site, first email, two domains, shared and personal addresses, a Product updates newsletter and a transactional receipt. Each scenario uses the minimal account and simulated email.",
  scope: 'app',
  seeds: { desk: seedDesk, buffape: seedBuffApe },
});
