// Mail that comes from her (C-139). Her domain's records follow the email service in use: SES's six
// are C-097's scenes (sending-domain, domain-checking), the one that isn't right now leads the card
// (domain-wrong), and ready says "Mail now goes from hello@…" with the name each line on it carries
// (domain-ready). New here: ready once Sam is on the team; Resend, which sends only from its own
// address, so her mail never goes from hers, with Home leading her to that page and moving on to
// the update once she has seen it, and More saying so (C-144); the records asked again after a
// change of service, with More and Home leading her there; and the console's read-only mail
// settings, as a self-hosted server has them, with no balances. Development's default is
// console-providers-test's: production won't start without a shared domain, so no scene draws
// one missing.

import { ownServer } from './data/console-providers.ts';
import { fromOf, hostMail, linesOf, movedDomain, resendProvider } from './data/mail-from-you.ts';
import { one, type Scene } from './scene-kit.ts';
import { onOverview } from './scenes-console-providers.ts';
import { at, domain, domainHome, serverSends } from './scenes-domain.ts';
import { more } from './scenes-shell.ts';

const T = 'Mail from you';

/** The server moved to SES from the mail server her records came from: they are asked again. */
const again = movedDomain.service !== movedDomain.server;

export const mailFromYouScenes: Scene[] = [
  one('mail-that-comes-from-you', `${T} · ready, with Sam on the team`, 'DomainView', {
    ...at('ready'),
    from: fromOf(domain.name, linesOf(true)),
  }),
  one(
    'mail-that-comes-from-you-server-home',
    `${T} · Home, next: see where her mail goes from`,
    'ShellHomeView',
    { ...domainHome, domain: 'server', next: 'domain-server' },
  ),
  one(
    'mail-that-comes-from-you-resend',
    `${T} · Resend, which sends only from its own address`,
    'DomainView',
    serverSends('records', resendProvider),
  ),
  one(
    'mail-that-comes-from-you-server-more',
    `${T} · More, from the server’s address`,
    'ShellMoreView',
    { ...more, address: 'server' },
  ),
  one(
    'mail-that-comes-from-you-server-update',
    `${T} · Home moves on to the update once she has seen it`,
    'ShellHomeView',
    { ...domainHome, domain: 'server', next: 'update' },
  ),
  one(
    'mail-that-comes-from-you-more',
    `${T} · More, her address needs new records`,
    'ShellMoreView',
    {
      ...more,
      address: again ? 'again' : 'ready',
    },
  ),
  one(
    'mail-that-comes-from-you-home',
    `${T} · Home, next: her domain's new records`,
    'ShellHomeView',
    {
      ...domainHome,
      domain: 'ready',
      domainHeld: again,
      next: again ? 'domain-again' : 'update',
    },
  ),
  one('mail-that-comes-from-you-again', `${T} · a new email service, its records`, 'DomainView', {
    ...at('records'),
    again,
  }),
  onOverview(
    'mail-that-comes-from-you-console-own',
    'Services, a self-hosted server: its own shared domain, the footer off, no balances',
    ownServer,
    hostMail.selfHosted,
  ),
];

export const mailFromYouFlows = [
  {
    key: 'mail-that-comes-from-you',
    title: 'Mail that comes from her',
    steps: [
      {
        scene: 'sending-domain',
        caption: 'With Amazon SES: six records for her domain, each with what it does and Copy.',
      },
      { scene: 'domain-checking', caption: 'One Check looks for all six.' },
      {
        scene: 'domain-wrong',
        caption:
          'One isn’t right: what to do leads, and only that record shows, with how much was found.',
      },
      {
        scene: 'domain-ready',
        caption: 'Ready: mail goes from hello@, and each line carries its name.',
      },
      {
        scene: 'mail-that-comes-from-you',
        caption: 'With Sam on the team, his address goes with his own name too.',
      },
      {
        scene: 'mail-that-comes-from-you-server-home',
        caption:
          'On a server with Resend or a mail server, Home’s next step is to see where her mail goes from.',
      },
      {
        scene: 'mail-that-comes-from-you-resend',
        caption:
          'With Resend or a mail server, mail goes from the server’s address with her name: no records, and the two ways to send as her.',
      },
      {
        scene: 'mail-that-comes-from-you-server-more',
        caption:
          'She closes it. More says her mail goes from the server’s address: a fact, not a step left.',
      },
      {
        scene: 'mail-that-comes-from-you-server-update',
        caption:
          'Home moves on to the update. Reach sends to her people from the server’s address, so it never says it sends only to her.',
      },
      {
        scene: 'mail-that-comes-from-you-more',
        caption: 'The server moves to SES: More says her address needs new records.',
      },
      {
        scene: 'mail-that-comes-from-you-home',
        caption: 'Home’s next step says the same, and opens them.',
      },
      {
        scene: 'mail-that-comes-from-you-again',
        caption: 'The new records, and her Reach address until they’re found.',
      },
      {
        scene: 'console-providers',
        caption: 'Staff see the shared domain and the footer, each with its setting.',
      },
      {
        scene: 'mail-that-comes-from-you-console-own',
        caption:
          'A self-hosted server: its own shared domain, the footer off, and no balances, said as how it runs, not a fault.',
      },
      {
        scene: 'console-providers-test',
        caption:
          'In development, the development default. Production won’t start without a shared domain.',
      },
    ],
  },
];
