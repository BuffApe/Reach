/** Her own domain with the email service's records (C-097): what each does, and a provider that gives none. */
export default {
  'app.domain.purpose.bounces': 'Catches undelivered mail',
  'app.domain.purpose.allowed': 'Lets mail servers trust where it comes from',
  'app.domain.purpose.policy': 'Tells mail servers what to do with fakes',
  'app.domain.providerName': 'your mail provider',
  'prototype.state.domainSmtp': 'Domain: a mail server, which sends from its own address',
  'prototype.state.domainSmtpSeen': 'Domain: a mail server, its page seen, Home moves on',
  // Mail that comes from her (C-139): ready, from her own address, each address with its name; and
  // a change of email service, which asks for its records again.
  'app.domain.ready.from': 'Mail now goes from {sender}.',
  'app.domain.ready.names': 'Inboxes show each address with its name.',
  'app.domain.again.title': 'Your domain needs new records',
  'app.domain.again.body':
    'We changed how we send your mail. It still goes out, from your Reach address, until these are found.',
  // One record not right leads the card: what to do now, and how much of its step was found.
  'app.domain.wrong.lead':
    'We found the other {found, number}. Paste record {n} again where you manage {name}, exactly as it is.',
  'app.domain.foundOf': '{found, number} of {total, number} found',
  // With Resend or a mail server, BuffCore sends only from the service's own address, so her mail
  // never goes from hers: what happens instead, and the two ways to send as her.
  'app.domain.server.title': 'Your mail goes from this server’s address',
  'app.domain.server.body':
    'This server sends through {service}, which sends only from its own address. Inboxes show your name, and replies come back to your line in Reach.',
  'app.domain.server.ways': 'To send from {name}',
  'app.domain.server.ses':
    'Whoever runs this server switches its email service to Amazon SES. Your records then show here.',
  'app.domain.server.own':
    'Or, if this server sends for your business alone, they set its email service’s own address to {sender}.',
  'app.domain.server.share': 'Send this to whoever runs Reach',
  'app.domain.server.shareText':
    'Could you help me send from {name} in Reach? It sends through {service}, which sends only from its own address. If you switch its email service to Amazon SES, Reach shows me the records to add. Or, if this server sends for my business alone, set the email service’s own address to {sender}.',
} satisfies Record<string, string>;
