/** Templates (C-069) and layouts and signatures (C-088): who gets what, what a save changes, and the way back. */
export default {
  'app.tpl.add': 'Add a template',
  'app.tpl.new': 'New template',
  'app.tpl.name': 'Name',
  'app.tpl.row': '{last} · {used}',
  // Mid-line on a row's meta line (SEND-14).
  'app.tpl.usedBy.flows': 'used by {flows}',
  'app.tpl.row.unused': 'no flow uses it yet',
  'app.tpl.usedBy.none': 'No flow uses it yet',
  'app.tpl.usedBy.label': 'Used by',
  'app.tpl.who.label': 'Who gets it, and when',
  'app.tpl.who.receipt': 'The customer, when your product tells us an order was paid',
  'app.tpl.who.reset':
    'The person who asked, when your product tells us they forgot their password',
  'app.tpl.who.code': 'The person signing in, when your product asks us for a code',
  'app.tpl.link.label': 'Your product',
  'app.tpl.link.on': 'Connected. It last told us something {when}.',
  'app.tpl.link.noneYet': 'Connected. It has not told us anything yet.',
  'app.tpl.link.off': 'Not connected. Nothing goes out until your product starts telling us.',
  'app.tpl.cost.label': 'What it costs',
  'app.tpl.how': 'How this email works',
  'app.tpl.cost':
    'Each email costs about {rate}, the same as all your emails (an update to {people} people takes at most {sendCost}). They add up in one running total, and a cent leaves your balance of {balance} each time it reaches one. {count, plural, =0 {None has gone yet.} one {Since you started on {start}, # sent: {spent}.} other {Since you started on {start}, # sent: {spent}.}} At {zero} they wait, and go out when you add money.',
  'app.tpl.testFree': 'A test is free: it goes to you, and nothing is taken from your balance.',
  'app.tpl.save.first': 'Save',
  'app.tpl.purpose.label': 'What it is for',
  'app.tpl.line.flow': 'The flow that sends it decides this. Change it there.',
  'app.tpl.held.people':
    '“{name}” is empty for {count, plural, one {# person} other {# people}} in “{flow}”: {names}. Their emails wait, so nothing goes out with a gap.',
  'app.tpl.held.sample':
    'The sample person has no “{name}”. Nobody real waits on it yet; once it is live, anyone without it waits.',
  'app.tpl.fallback': 'If it is empty, use this word',
  'app.tpl.fallbackHelp': 'Left blank, the email waits instead.',
  'app.tpl.source.person': 'From the person',
  'app.tpl.source.event': 'From the event your product sends',
  // A template her product sends with one call (C-137): its values come from that call (C-144).
  'app.tpl.source.call': 'From your product’s call',
  // A value of a template a flow sends from an event and her product also calls for (C-144).
  'app.tpl.source.eventOrCall': 'From the event, or your product’s call',
  'app.tpl.source.business': 'From your site profile',
  // What saving does, in one caption by Save (SEND-15).
  'app.tpl.saveNote.flows': 'Live for {flows} as soon as you save. You can go back.',
  'app.tpl.saveNote.waiting':
    'Live for {flows} as soon as you save, for the {waiting, plural, one {# person} other {# people}} waiting too. You can go back.',
  'app.tpl.saveNote.product': 'Live for {flows} as soon as you save. You can go back.',
  'app.tpl.saveNote.none': 'No flow uses it yet, so saving changes nothing scheduled.',
  'app.tpl.saved.title': 'Saved as version {n}, and live now',
  'app.tpl.saved.body':
    'Every email it sends from now on uses it. Emails already sent are not changed.',
  'app.tpl.saved.undo': 'Go back to version {n}',

  'prototype.state.templateFallback': 'Template: a word fills the empty value',
  'prototype.state.templateNew': 'Template: one she is adding',
  'prototype.state.lookUndone': 'Layout: saved, then gone back',
  'prototype.state.lookNoAddress': 'Layout: her postal address is missing',

  'app.look.preferences': 'Choose what you hear about',
  'app.look.style.bold.help': 'A strong colored bar across the top.',
  'app.look.style.soft.help': 'A light tint across the top.',
  'app.look.style.plain.help': 'A thin gray line, like a note from a person.',
  // Each explanation is one caption (SEND-16).
  'app.look.logoFrom': 'From your site profile',
  'app.look.logoFile': '{file}, a file you picked',
  'app.look.logoBox.site': 'Your logo, from your site profile',
  'app.look.colors': 'Colors come from your site profile.',
  'app.look.logoChange': 'Use a different logo',
  'app.look.logoSite': 'Use the logo from my site profile',
  'app.look.sigRow': '{first} · {used}',
  'app.look.sigRow.unset': 'Not set yet · {used}',
  'app.look.saveNote.layout':
    'Changes every email from {lines} from now on, scheduled ones too. You can go back.',
  'app.look.saveNote.shared':
    'Changes your emails until your own address is ready, scheduled ones too. You can go back.',
  'app.look.saveNote.person':
    'Changes how every email you send ends, scheduled ones too. You can go back.',
  'app.look.saveNote.line':
    'Changes how every email from {name} ends, replies too. You can go back.',
  'app.look.saved.body': 'Every email from now on uses it. Emails already sent are not changed.',
  'app.look.undo.layout': 'Go back to the last layout',
  'app.look.undo.signature': 'Go back to the last signature',
} satisfies Record<string, string>;
