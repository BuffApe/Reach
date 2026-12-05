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
import { hostMailOf } from './host-mail.ts';
import { identity } from './identity.ts';
import desk from './modules/desk/manifest.ts';
import money from './modules/money/manifest.ts';
import siteRead from './modules/site_read/manifest.ts';
import team from './modules/team/manifest.ts';
import { topupCatalog, topupPayments } from './topup-plans.ts';

export { identity } from './identity.ts';

const production = productionSetup(process.env.APE_ENV ?? 'development');

// The host's mail settings (C-139): production refuses to start without its shared domain.
const mail = hostMailOf(process.env, production);

// A domain's records come from the email service that is on (C-097, C-139): the fake SES when none is.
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
    // "Sent with BuffApe Reach" under every email (Q12): on unless a self-hosted server turns it off.
    channels: { footer: mail.footer ? FOOTER : null },
    // The shared Reach domain mail goes from until a business has its own (Q7): the host's own,
    // and development's placeholder when it set none (C-139). And the footer's setting, which the
    // console shows, and where a workspace writes to Reach's team when it is paused (C-130).
    reach: {
      ...(mail.sharedDomain ? { sharedDomain: mail.sharedDomain } : {}),
      footer: mail.footer,
      supportEmail: 'support@buffape.com',
    },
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
