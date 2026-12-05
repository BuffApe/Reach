/** Flows (C-068): what a flow costs, what off means, who a change reaches, Undo, and who a new one reaches. */
export default {
  'app.flows.cost.label': 'What it costs',
  'app.flows.cost.body':
    'About {rate} per email, from your balance of {balance}. {sent, plural, =0 {None sent yet.} one {# email so far: {spent}.} other {# emails so far: {spent}.}}',
  'app.flows.offNote':
    'While it is off, nobody new gets in. {now, plural, =0 {Nobody is in it now.} one {The # person in it waits where they are, and carries on when you turn it back on.} other {The # people in it wait where they are, and carry on when you turn it back on.}}',
  'app.flows.switch.on': 'On',
  'app.flows.switch.off': 'Off',
  'app.flows.duplicate.title': '“{name}” is already on',
  'app.flows.duplicate.body':
    'It does the same job for the same people. If you turn this one on too, each of them gets the emails from both.',
  'app.flows.duplicate.short': 'Both would email the same people. Tap for what to do.',
  'app.flows.duplicate.action': 'Turn that one off',
  'app.flows.duplicate.offTitle': '“{name}” is off',
  'app.flows.duplicate.offBody':
    'Nobody new gets in. {now, plural, =0 {Nobody was in it.} one {The # person in it waits where they are.} other {The # people in it wait where they are.}} You can turn it back on from Flows.',
  'app.flows.removed': 'Removed “{step}”',
  'app.flows.undo': 'Undo',
  'app.flows.matches.body':
    'When you turn it on, {count, plural, one {this # person gets} other {these # people get}} the first email at 10:00 AM their time, then anyone new who matches. That costs {cost} for them, from your balance of {balance}.',
  'app.flows.matches.none':
    'When you turn it on, anyone new who matches gets it. Until then it costs nothing.',
  'app.flows.matches.more': 'and {n} more',
  'app.flows.tell.you': 'Tells you with {how}',
  // A step that tells her of a reply, in a flow a reply stops: both happen (C-144).
  'app.flows.tell.you.reply': 'A reply stops it for them, and tells you with {how}',
  'app.flows.who.you': 'You',
  'app.flows.yourSentence': 'You said: “{sentence}”',
  // The card of who is in it now (C-144), titled as the count over it says it.
  'app.flows.people.now': 'In it now',
  'app.flows.people.finished': 'Finished',
  'app.flows.people.replied': 'Replied',
  // Who left early: the title, and why each one did under their name (SEND-08).
  'app.flows.people.left': 'Left early',
  'app.flows.left.paid': 'Paid on {date}',
  'app.flows.left.replied': 'Replied on {date}',
  'app.flows.left.stopped': 'Asked us to stop on {date}',
  'app.flows.people.more': 'and {n} more',
  'app.flows.audience.topic': "Only people who agreed to {topic} and haven't asked us to stop",
  'app.flows.audience.all':
    'Everyone it is for: a receipt, a code or a reset needs no yes, so nobody is skipped',
  'app.flows.audience.allCounts':
    '{sent, plural, =0 {None sent yet} one {# sent so far} other {# sent so far}}',
  'app.flows.audience.counts':
    '{got, plural, =0 {Nobody has got it yet} one {# person got it} other {# people got it}} · {skipped, plural, =0 {nobody skipped} one {# skipped: tap to see who and why} other {# skipped: tap to see who and why}}',
  'app.flows.audience.today':
    '{match, plural, =0 {Nobody matches today} one {# matches today} other {# match today}} · {skipped, plural, =0 {nobody skipped} one {# skipped: tap to see who and why} other {# skipped: tap to see who and why}}',
  'app.flows.why': '{name}: {why}',
  'app.flows.quoted': '“{name}”',
  'app.flows.waitList':
    '{n, plural, =0 {no flow of yours} one {your flow {names}} other {your flows {names}}}',
  'app.ask.audience.consent': "Only people who haven't answered: never anyone who asked us to stop",
  'app.ask.audience.topic': "Only people who agreed to email and haven't asked us to stop",
  'app.ask.audience.counts':
    '{to, plural, =0 {Nobody gets it} one {# person gets it} other {# people get it}} · {skipped, plural, =0 {nobody skipped} one {# skipped: tap to see who and why} other {# skipped: tap to see who and why}}',
  'app.flows.why.stopped': 'asked us to stop on {date}',
  'app.flows.why.unknown': "hasn't answered",
  'app.flows.why.no': 'said no',
  'app.flows.why.yes': 'already said yes on {date}',
} satisfies Record<string, string>;
