/** The words of Lines (C-060): everything the business talks through. Email addresses only for now. */
export default {
  'app.more.lines': 'Lines',
  'app.more.linesHelp': 'Everything your business talks through',

  'app.lines.title': 'Lines',
  'app.lines.add': 'Add an address',
  'app.lines.note.shared':
    'For now, everything you send goes out from this one address. Your own addresses come with your own domain.',
  'app.lines.note.waiting': 'Your own addresses will work as soon as your domain is ready.',
  'app.lines.note.ready': 'Everything your business talks through, in one place.',
  'app.lines.status.ready': 'Ready',
  'app.lines.status.waiting': 'Waiting for your domain',
  // A row's line two says where it stands only when it isn't ready (PEOPLE-12); the note says why.
  'app.lines.row.waiting': 'Waiting',
  // Short, so "Support · The team’s · Can’t send" keeps line two at 390; the note says "for now".
  'app.lines.row.held': 'Can’t send',
  'app.lines.row.own': 'Own',

  'app.line.purpose': 'What is it for?',
  'app.line.purpose.sales': 'Sales',
  'app.line.purpose.support': 'Support',
  'app.line.purpose.signups': 'Social sign-ups',
  'app.line.purpose.own': 'Your own line',
  'app.line.hours': 'Hours',
  'app.line.hours.any': 'Any time',
  'app.line.hours.weekdays': 'Weekdays, {from} to {to}',
  'app.line.hours.other': 'Hours vary by day',
  'app.line.can': 'What it can do',
  'app.line.can.email': 'Sends and receives email.',
  'app.line.owner': 'Who has it',
  'app.line.you': 'You',
  'app.line.codes.label': 'Login codes',
  'app.line.codes.body': 'Only you see the codes this address receives.',
  'app.line.messages': 'Recent messages',
  'app.line.none': 'Nothing yet. Messages sent and received here will show up.',
  'app.line.noneWaiting': 'Nothing yet. This address works once your domain is ready.',
  'app.line.received': 'Received',
  'app.line.sent': 'Sent',

  'prototype.group.lines': 'Lines',
  'prototype.state.linesShared': 'Lines: only the shared address',
  'prototype.state.linesWaiting': 'Lines: waiting for the domain',
  'prototype.state.linesSeveral': 'Lines: several addresses',
  'prototype.jLines': 'See and name her lines',
  'prototype.jLines.more': 'More now lists Lines.',
  'prototype.jLines.lines': 'Her addresses, each ready, with what it is for.',
  'prototype.jLines.line':
    'One line: its address, hours, what it can do, and that it keeps login codes to her.',
  'prototype.jLines.name': 'She names it: social sign-ups.',
  'prototype.jLines.back': 'Back on Lines, with the new purpose.',
  'prototype.jLines.add': 'Add an address adds one on her domain.',

  // A domain whose record changed after it was ready (C-087): its addresses wait, mail still arrives.
  'app.lines.note.held':
    'A record on {domain} changed, so its addresses can’t send for now. Mail to them still arrives.',
  'app.lines.note.heldSend': 'A record on {domain} changed, so its addresses can’t send for now.',
  'app.lines.status.held': 'Can’t send for now',
  'app.lines.fix': 'Fix the record',
  'app.line.held':
    'A record on {domain} changed. Mail to this address still arrives; sending waits until it’s fixed.',
  'app.line.heldSend': 'A record on {domain} changed. Sending waits until it’s fixed.',
  'app.line.noneHeldSend': 'Nothing yet. This address can’t send for now.',
  'app.line.codes.bodyOf': 'Only {name} sees the codes this address receives.',
  'app.home.domainHeld.title': '{domain} needs a fix',
  'app.home.domainHeld.fix': 'Fix it',
  'app.home.domainHeld.see': 'See lines',
  // A Watcher's Home has no step: who takes them, in the step's place (C-087 round 2).
  'app.home.watcher':
    '{first} and the team set up {workspace} and bring its people in. You read and add notes.',

  'prototype.group.buffape': 'BuffApe’s own workspace',
  'prototype.state.bxHome': 'BuffApe: Dalia’s Home',
  'prototype.state.bxLines': 'BuffApe: its lines on two domains',
  'prototype.state.bxMate': 'BuffApe: Nia’s phone, a teammate',
  'prototype.state.bxWatcher': 'BuffApe: Helen’s phone, a watcher',
  'prototype.state.bxHeld': 'BuffApe: a record broke on one domain',
  'prototype.state.bxEmpty': 'BuffApe: before its domains',
  'prototype.jBuffApe': 'BuffApe’s own workspace, from each phone',
  'prototype.jBuffApe.home':
    'Dalia, the owner, opens BuffApe: it is set up, and its people come next.',
  'prototype.jBuffApe.more': 'More lists Lines.',
  'prototype.jBuffApe.lines':
    'Its lines on two domains: the team’s shared ones first, then each person’s own.',
  'prototype.jBuffApe.codes': 'signup@ is for social sign-ups, and keeps its login codes to Dalia.',
  'prototype.jBuffApe.mate':
    'On Nia’s phone her own address is hers; Dalia’s and Marco’s are theirs.',
  'prototype.jBuffApe.mateCodes': 'Nia opens signup@: only Dalia sees its codes.',
  'prototype.jBuffApe.watcher': 'Helen watches: she reads every line, and adds or changes none.',
  'prototype.jBuffApe.watcherLine': 'On a line she reads what it is for; she can’t change it.',
  'prototype.jBuffApe.watcherHome': 'Her Home has no step to take.',
  'prototype.jBuffApeHeld': 'BuffApe: a domain’s record breaks',
  'prototype.jBuffApeHeld.lines':
    'A record on its product’s domain changed: the addresses there can’t send; the others work.',
  'prototype.jBuffApeHeld.line': 'support@ there says sending waits, and mail still arrives.',
  'prototype.jBuffApeHeld.home': 'Home says it once, with Fix it.',
  'prototype.jBuffApeHeld.watcher': 'Helen sees it too, with no fix to make.',
  'prototype.jBuffApeHeld.fix': 'Fix it opens the domain, with the record to paste named.',
  'prototype.jBuffApeHeld.fixed': 'Checked: every line works again.',
} satisfies Record<string, string>;
