/** Her own domain with the email service's records (C-097): what each does, and a provider that gives none. */
export default {
  'app.domain.purpose.bounces': 'Catches undelivered mail',
  'app.domain.purpose.allowed': 'Lets mail servers trust where it comes from',
  'app.domain.purpose.policy': 'Tells mail servers what to do with fakes',
  'app.domain.provider':
    "Add the records from {provider}'s help where you manage {name}. We check these two:",
  'app.domain.providerName': 'your mail provider',
  'app.domain.spfHint': "Your provider's own, from its help pages. It starts with v=spf1.",
  'prototype.state.domainSmtp': 'Domain: a mail server that gives no records',
  'prototype.state.domainSmtpWaiting': 'Domain: no records given, one not seen yet',
} satisfies Record<string, string>;
