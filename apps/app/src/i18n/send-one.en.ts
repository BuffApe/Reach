/**
 * Send one email from your product (C-137): the call to copy on Sources and on a template, which key
 * goes in it and what Reach answers, Last sent, and the email in a person's timeline and in Sent.
 */
export default {
  'app.sendOne.title': 'Send an email from your product',
  // One line above the code: what one call sends, from where, and what each email costs.
  'app.sendOne.body':
    'Your server makes this call to send one receipt, code or reset to one person. Each costs about {rate}, the same as all your emails.',
  'app.sendOne.copy': 'Copy the call',
  // One line under the code: which key goes in it.
  'app.sendOne.key': '{placeholder} is the key your product already sends events with.',
  'app.sendOne.key.lost':
    '{placeholder} is the key your product already sends events with. Lost it? A new key stops the old one at once.',
  'app.sendOne.whole': 'Your new key is in it. Copy it now: we show it only once.',
  // The two parts of the answer, each over its code.
  'app.sendOne.answer': 'We answer at once',
  'app.sendOne.status': 'Then ask how it went: sent, or held and why',
  'app.tpl.send.title': 'Send from your product',
  'app.tpl.send.body':
    'Your server makes this call to send {name} to one person, from {line}. Each costs about {rate}, the same as all your emails.',
  // On a template a flow already sends, first: so nobody gets it twice.
  'app.tpl.send.flow':
    '{count, plural, one {{flow} already sends this. Send it from your product only for what that flow doesn’t cover.} other {{flow} already send this. Send it from your product only for what those flows don’t cover.}}',
  'app.tpl.send.not':
    'Your product can’t send this one itself: it goes out from an update or a flow, where consent is checked.',
  'app.tpl.saveNote.call':
    'Live for {flows} and your product’s sends as soon as you save. You can go back.',
  'app.tpl.saveNote.callOnly':
    'Live for your product’s sends as soon as you save. You can go back.',
  'app.tpl.lastSent': 'Last sent',
  'app.tpl.lastSent.period': 'Since {date}',
  'app.tpl.lastSent.product': 'From your product',
  'app.tpl.lastSent.flow': 'From {flow}',
  'app.tpl.lastSent.own': 'Sent on its own',
  'app.tpl.lastSent.last': 'The last to {who}, {when}',
  'app.tpl.lastSent.none': 'None yet',
  // {time} as Sent says it: the time today, else the day with it ("Nov 18, 4:19 AM").
  'app.tpl.previewFrom.send': 'Filled in from your product’s send to {who}, {time}.',
  'app.person.recent.product': 'From your product · {template}',
  'app.person.recent.held.balance': 'Held until you add money',
  'app.person.recent.held.spam': 'Held: our checks found it looks like spam',
  // The pane's head already names the line it went from (C-144).
  'app.thread.fromProduct': 'From your product · {template}',
  // Sent keeps all of it (C-144): a filter by who sent it, and opening Sent that way each time.
  'app.inbox.sent.by': 'Sent by',
  'app.inbox.sent.by.any': 'Anyone',
  'app.inbox.sent.by.team': 'Your team',
  'app.inbox.sent.by.product': 'Your product',
  'app.inbox.sent.by.emptyTitle': 'Nothing sent that way yet',
  'app.inbox.sent.by.emptyBody': 'Nothing in Sent was sent by {by}.',
  'app.inbox.sent.opens.make': 'Open Sent like this each time',
  'prototype.jSendOne': 'Maya’s product sends one email',
  'prototype.jSendOne.sources':
    'Sources: beside the event to copy, the call that sends one email from her product, a password reset.',
  'prototype.jSendOne.template': 'Her Password reset has its own call: no flow sends it.',
  'prototype.jSendOne.sent':
    'People asked her app for resets this week, Tomas the last. Her product sent each with that call, and Reach filled it in.',
  'prototype.jSendOne.person':
    'Tomas’s page: his reset, from your product, at the time Sent gives it. It opens in Sent.',
  'prototype.jSendOne.inSent': 'In Sent: his reset, from your product, with her business’s mark.',
  'prototype.jSendOne.counted': 'Password reset counts them under Last sent.',
  'prototype.jSendOne.receipt':
    'Her Receipt: its flow already sends it when someone pays, so the call is for what the flow doesn’t cover.',
  'prototype.jSendOne.marketing':
    'Monthly notes, a newsletter: no call, since it goes out where consent is checked.',
};
