/**
 * The words of ready-made playbooks (C-033): the list in Reaches, one playbook before and after it
 * is on, the asks before one opens (a shared link, what starts a sentence), and its numbers on Home.
 * The playbooks' own names, lines and steps are content.
 */
export default {
  'app.playbooks.title': 'Playbooks',
  'app.playbooks.intro':
    'Ready-made recipes, with their words written from your website and what Reach knows. Nothing runs until you turn it on.',
  'app.playbooks.running': 'Running',
  'app.playbooks.ready': 'Ready to turn on',
  'app.playbooks.later': 'After the first release',
  'app.playbooks.laterHelp': 'For a shop, a salon or a clinic. Open one to read its steps.',
  'app.playbooks.own': 'Or start your own',
  'app.playbooks.shared': 'Copy a playbook someone shared',
  'app.playbooks.sharedHelp':
    'Paste the link another founder sent you. Reach writes its words again for your business.',
  'app.playbooks.sentence': 'Say it in a sentence',
  'app.playbooks.sentenceHelp':
    'Say what should happen. Reach shows it back as steps for you to check.',
  'app.playbooks.summary': '{on} on, and more ready to turn on',
  'app.playbooks.did': '{sent, plural, =0 {Nothing sent yet} other {# sent}}',
  'app.playbooks.state.needs.consent': 'Needs a yes',
  'app.playbooks.pick': 'Pick a playbook to read its steps.',

  'app.playbook.turnOn': 'Turn on',
  'app.playbook.hint.ready': 'Starts with the next person who gets in · nothing goes now',
  'app.playbook.hint.takeover': 'Turns off “{flow}” · nothing goes now',
  'app.playbook.overlap':
    '{names} {count, plural, one {writes} other {write}} to new sign-ups too: with all of them on, someone’s first week is at most {n, plural, one {# email} other {# emails}}, within your weekly limit of {limit}.',
  'app.playbook.overlap.over':
    '{names} {count, plural, one {writes} other {write}} to new sign-ups too: with all of them on, someone’s first week comes to {n, plural, one {# email} other {# emails}}, past your weekly limit of {limit}, so the checks skip what goes over it.',
  'app.playbook.switch.on': 'On',
  'app.playbook.switch.off': 'Off',
  'app.playbook.switchHelp':
    'Turning it off stops anyone new getting in. Its people and numbers stay.',
  'app.playbook.nextBody': 'Nothing has gone yet. It starts with the next person who gets in.',
  'app.playbook.numbers': 'Since it went on',
  'app.playbook.numbers.none': 'Nothing sent yet',
  'app.playbook.numbers.line': '{sent} sent · {replied} replied · {skipped} skipped',
  'app.playbook.numbers.stopped':
    '{sent} sent · {replied} replied · {skipped} skipped · {stopped} stopped',
  'app.playbook.numbers.who': 'See who',
  'app.playbook.numbers.flow': 'See the flow',
  'app.playbook.numbers.sent': '{sent} sent{skipped, plural, =0 {} other { · # skipped}}',
  'app.playbook.tell.title': 'Tell me if they reply',
  'app.playbook.tell.detail': 'A note on Home',
  'app.playbook.tell.reply': 'A reply stops it for them, and puts a note on Home',
  'app.playbook.numbers.spent': 'So far: {spent}.',
  'app.playbook.numbers.free': 'It costs nothing until someone gets in.',
  'app.playbook.locked': 'To change its steps, turn it off first.',
  'app.playbook.unlocked': 'Turned on again, the people in it carry on with these steps.',
  'app.playbook.short.email': 'about {rate} an email',
  'app.playbook.short.text': 'about {rate} a text',
  'app.playbook.short.checks': 'every send checked',
  'app.playbook.short.triage': 'under a cent a message',
  'app.playbook.short.check': 'free',
  'app.playbook.more': 'Who, its words, cost and checks',
  'app.playbook.less': 'Show less',
  'app.playbook.who': 'Who it reaches',
  'app.playbook.words': 'Its words',
  'app.playbook.cost': 'What it costs',
  'app.playbook.gate': 'Checked before every send',
  'app.playbook.checks': 'Checks',
  'app.playbook.costBody': 'About {rate} an email, from your balance of {balance}.',
  'app.playbook.costText':
    'About {rate} a text, from your balance, once Reach sends texts after the first release.',
  'app.playbook.looking': 'Nothing goes while you look at it.',
  'app.playbook.cost.triage':
    'Sorting and drafting each message costs under a cent, from your balance. It never sends.',
  'app.playbook.cost.check': 'Free: checking a send costs nothing.',
  'app.playbook.gateBody':
    'Every email it sends passes the same checks as any send: whether they agreed, quiet hours, how many they had this week, and the unsubscribe link. One that fails is held, and you are told why.',
  'app.playbook.gateText':
    'Every text it sends passes the same checks as any send: whether they agreed to texts, quiet hours, how many they had this week, and the STOP line. One that fails is held, and you are told why.',
  'app.playbook.gate.triage':
    'It never sends: each reply goes only when you send it, through the same checks.',
  'app.playbook.gate.check':
    'This is the check. It holds a send that would reach someone who did not agree, at night in their time, or too often.',
  'app.playbook.later.title': 'This one comes after the first release',
  'app.playbook.later.body':
    'Reach serves shops, salons and clinics after the first release, with numbers and texts. Its steps are here to read.',
  'app.playbook.need.consent.title': 'Nobody has said yes to offers',
  'app.playbook.need.consent.body':
    '{count} people agreed to email, but none of them has been asked about offers. Ask them first: it goes only to those who say yes.',
  'app.playbook.need.consent.action': 'Ask about offers',
  'app.playbook.shared.title': "From {by}'s playbook at {business}, made to fit your business",
  'app.playbook.link.body':
    'Paste the link another founder sent you. Reach opens their playbook and writes its words again for your business. Nothing turns on yet.',
  'app.playbook.link.label': 'The link they sent you',
  'app.playbook.link.open': 'Open it',
  'app.playbook.trigger.title': "Reach couldn't tell what starts it",
  'app.playbook.trigger.body':
    'Pick what starts it. Then add what it should do, and check the steps.',

  'app.home.playbook.see': 'See it',
  'app.home.playbook.fresh': 'Turned on today.',
  'app.home.playbook.spent': 'So far: {spent}.',
  'app.home.playbook.replied': '{name} replied',

  'prototype.group.playbooks': 'Playbooks',
  'prototype.state.playbooksList': 'Playbooks: what is running and ready',
  'prototype.state.playbookReady': 'Playbook: before it is on',
  'prototype.state.playbookEmail': 'Playbook: its email, whole',
  'prototype.state.playbookOn': 'Playbook: just turned on',
  'prototype.state.playbookWeek': 'Playbook: running, a week on',
  'prototype.state.playbookHome': 'Playbook: its numbers on Home',
  'prototype.state.playbookOff': 'Playbook: turned off',
  'prototype.state.playbookLink': 'Playbook: the link someone shared',
  'prototype.state.playbookShared': 'Playbook: copied from another founder',
  'prototype.state.playbookSentence': 'Playbook: from a sentence',
  'prototype.state.playbookTrigger': 'Playbook: a sentence, what starts it?',
  'prototype.state.playbookCannot': "Playbook: can't turn on yet",
  'prototype.state.playbookLater': 'Playbook: after the first release',

  'prototype.jPlaybook': 'Maya turns on a ready-made playbook',
  'prototype.jPlaybook.reaches': 'Reaches has a row for Playbooks, with how many are on.',
  'prototype.jPlaybook.list':
    'What is running, and what is ready, each with what it does in a line.',
  'prototype.jPlaybook.open':
    'She taps the welcome series: its recipe, its words written from her site, who it reaches and what it costs.',
  'prototype.jPlaybook.email':
    'She reads its third email whole, the first-week check-in, with Edit for any word.',
  'prototype.jPlaybook.on':
    'She turns it on. Nothing has gone; the switch says so, and its steps now only read.',
  'prototype.jPlaybook.week': 'A week on, its numbers: sent, replied, skipped and stopped.',
  'prototype.jPlaybook.home': 'The same numbers on Home, and who replied.',
  'prototype.jPlaybook.off': 'She turns it off: nobody new gets in.',
  'prototype.jPlaybook.link': 'Rafael sent her a link to a playbook: she pastes it.',
  'prototype.jPlaybook.shared': 'His playbook, made to fit her business.',
  'prototype.jPlaybook.sentence': 'Or she says one in a sentence, and checks the steps.',
  'prototype.jPlaybook.trigger': "A sentence Reach can't read: it asks what starts it.",
  'prototype.jPlaybook.cannot':
    'In Trial ended she picks a month off: nobody has said yes to offers, so it says where to ask first.',
  'prototype.jPlaybook.spanish': 'The same list, in Spanish.',
} satisfies Record<string, string>;
