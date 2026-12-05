/**
 * The server's mail settings on the Overview's providers panel (C-139): the shared domain and the
 * "Sent with BuffApe Reach" footer, read only, each named by the setting it is set by. Production
 * won't start without a shared domain, so only development's default is said as such.
 */
export default {
  'admin.reach.mail.domain': 'Shared domain',
  'admin.reach.mail.domain.dev': '{domain}, the development default',
  'admin.reach.mail.footer': 'Footer',
  'admin.reach.mail.on': '“Sent with BuffApe Reach” on every email',
  'admin.reach.mail.off': 'Off',
  'admin.reach.mail.where':
    'Set on the server, not here: settings.reach.sharedDomain and settings.reach.footer.',
} satisfies Record<string, string>;
