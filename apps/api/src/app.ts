import { productionSetup } from '@buffcore/config';
import { buffcoreModules } from '@buffcore/modules';
import { defineApp } from '@buffcore/server';
import { setDns } from 'channels-extension/dns';
import { setRecordSource } from 'channels-extension/record-source';
import { FOOTER } from 'reach-extension';
import product from '../../../buffcore.config.ts';
import { ai } from './ai.ts';
import { domainDns } from './domain-dns.ts';
import { recordSourceFor } from './email-records.ts';
import { extensions } from './extensions.gen.ts';
import { identity } from './identity.ts';
import desk from './modules/desk/manifest.ts';
import money from './modules/money/manifest.ts';
import siteRead from './modules/site_read/manifest.ts';
import team from './modules/team/manifest.ts';
import { topupCatalog, topupPayments } from './topup-plans.ts';

export { identity } from './identity.ts';

const production = productionSetup(process.env.APE_ENV ?? 'development');

// A domain's records come from the email service (C-097): the fake one outside production.
setRecordSource(recordSourceFor(production));
if (process.env.APE_ENV === 'production') setDns(domainDns);

/**
 * BuffCore, the extension, and the app's own website reader (C-002). Production and staging read
 * real websites; development and tests use the fake reader, which serves the seeded sites and
 * never reaches the internet.
 */
export default defineApp({
  product,
  modules: [
    ...buffcoreModules(product, { identity, ai }),
    ...extensions,
    siteRead,
    team,
    desk,
    money,
  ],
  settings: {
    site_read: { reader: production ? 'live' : 'fake' },
    // "Sent with BuffApe Reach" under every email, always on in version one (Q12).
    channels: { footer: FOOTER },
    // The shared Reach domain mail goes from until a business has its own (Q7): a placeholder
    // until the real one exists (the Owner's DNS and provider setup), set here when it does.
    // And where a workspace writes to Reach's team when they have paused its sending (C-130).
    reach: { sharedDomain: 'mail.reach.example', supportEmail: 'support@buffape.com' },
    // Her own Stripe account (C-110): Reach's Stripe Connect client id and secret come from the server's
    // environment, never from code. With neither, development uses the simulator and nowhere else connects.
    contacts: {
      stripe: {
        clientId: process.env.STRIPE_CONNECT_CLIENT_ID?.trim() ?? '',
        secret: process.env.STRIPE_CONNECT_SECRET?.trim() ?? '',
      },
    },
    // Adding money (C-094): a one-off plan for each top-up amount, sold on Stripe's own page. Stripe's
    // test key goes in the environment (STRIPE_SECRET_KEY), never here; with none, payments is off.
    payments: topupPayments,
  },
  catalogs: [topupCatalog],
});
