import { defineProduct } from '@buffcore/config';

/** What reach uses from BuffCore. Turning a feature on is a plan decision: `pnpm ape enable <feature>`. */
export default defineProduct({
  name: 'reach',
  buffcore: '0.8.39',
  platforms: ['web', 'ios', 'android'],
  locales: ['en', 'es'],
  // `push` is C-024's: the team's phones buzz through BuffCore's push (tokens, providers, quiet hours).
  features: ['ai', 'push'],
  // Journey 1: Maya signs in with an emailed code (Google and Apple are the Owner's). BuffCore
  // still needs "password" beside it until passwordless accounts arrive (v0.7).
  signIn: { methods: ['password', 'email-code'] },
  // Runs beside the API in `ape dev`: the jobs modules queue with `enqueue` (flows, sends, voicemail,
  // the morning brief and the AI jobs). Sized by C-043: it peaked near 420 MB in development under tsx,
  // so 768 MB keeps room; one copy, as no job needs two at once yet.
  processes: [
    { name: 'worker', entry: 'src/worker.ts', size: { cpus: 0.5, memoryMb: 768 }, count: 1 },
  ],
  // Limits for coding agents: what they may not read, what a person approves at merge
  // (the checks), and who. `pnpm ape agents write` writes their container and settings from it.
  agents: {
    hidden: [
      '.env',
      '.env.*',
      '!.env.example',
      '.secrets/',
      '*.pem',
      '*.key',
      '*.p12',
      '*.pfx',
      'id_rsa',
      'id_ed25519',
      '*.dump',
      '*.db',
      '*.sqlite',
    ],
    protected: [
      '/AGENTS.md',
      '/package.json',
      '/turbo.json',
      '/biome.json',
      '/tsconfig.base.json',
      '/vitest.shared.ts',
      '/.github/',
      '/.githooks/',
      '/secrets-allow.txt',
      '/plan/places.json',
    ],
    owners: [],
  },
  // What each extension may do, written by `ape add` after showing it (EXTENSIONS.md).
  extensions: {
    reach: { package: 'reach-extension', reads: ['content', 'contact'], hosts: [] },
    channels: { package: 'channels-extension', reads: ['content', 'contact'], hosts: [] },
    topup: { package: 'topup-extension', reads: [], hosts: [] },
    knowledge: { package: 'knowledge-extension', reads: ['content', 'contact'], hosts: [] },
    conversations: { package: 'conversations-extension', reads: ['content', 'contact'], hosts: [] },
    // Her own Stripe account, read only (C-110): sign-in and the token at connect.stripe.com, her customers'
    // names and emails from api.stripe.com. A person approves the place (`ape extension approve-places`).
    contacts: {
      package: 'contacts-extension',
      reads: ['contact'],
      hosts: ['connect.stripe.com', 'api.stripe.com'],
      places: ['api.stripe.com'],
    },
    flows: { package: 'flows-extension', reads: ['content', 'contact'], hosts: [] },
    payments: { package: '@buffcore/payments', reads: ['contact'], hosts: ['api.stripe.com'] },
    inboundmail: { package: 'inboundmail-extension', reads: ['content', 'contact'], hosts: [] },
  },
});
