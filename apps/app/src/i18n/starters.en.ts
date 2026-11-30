/**
 * The words of the two starter playbooks (C-082: Inbox triage and Check before send, on from the
 * first day, with Home's line) and of the welcome series (C-034). The playbooks' own names, lines
 * and steps are content.
 */
export default {
  'app.starters.row.sorted': '{n, plural, =0 {Nothing in yet} other {# sorted}}',
  'app.starters.row.checked': '{n, plural, =0 {Nothing sent yet} other {# checked}}',
  'app.starters.row.off': 'AI off',
  'app.starters.ready.welcome.name': 'Welcome series',
  'app.starters.ready.welcome.line':
    '{count, plural, =3 {Three} other {#}} emails in someone’s first week; the last asks how it is going.',
  'app.starters.ready.waitlist.name': 'Waitlist with referral ranks',
  'app.starters.ready.waitlist.line':
    'A page to join your launch list, where friends who confirm move people up.',
  'app.starters.ready.launch.name': 'Launch announcement',
  'app.starters.ready.launch.line': 'Tells everyone who agreed to updates that {business} is here.',
  'app.starters.ready.investor.name': 'Investor update',
  'app.starters.ready.investor.line':
    'Your monthly update, from this month’s numbers, one email each.',
  'app.starters.ready.beta-feedback.name': 'Beta feedback',
  'app.starters.ready.beta-feedback.line':
    'One question to your beta users: everyone now, or each one as they join.',
  'app.starters.ready.trial-ending.name': 'Trial ended: {count, plural, =2 {two} other {#}} emails',
  'app.starters.ready.trial-ending.line':
    '{count, plural, =2 {Two} other {#}} emails when a trial ends unpaid, then tells you who didn’t pay.',
  'app.starters.ready.onboarding.name': 'Onboarding nudges',
  'app.starters.ready.onboarding.line':
    'Nudges sign-ups who haven’t made a first note, then tells you who.',
  'app.starters.ready.pending': 'Coming soon',
  'app.starters.ready.existing': 'Other available playbooks',
  'app.starters.ready.business': 'your product',

  'app.starters.triage.week': 'This week',
  'app.starters.triage.weekHelp':
    'For {cost}, from your balance. It never sends: each reply goes only when you send it.',
  'app.starters.triage.none': 'Nothing has come in yet',
  'app.starters.triage.noneHelp':
    'It starts with the first message to any of your addresses, and costs nothing until then.',
  'app.starters.triage.rows': 'How much it does',
  'app.starters.triage.sort': 'Spam and machines’ mail',
  'app.starters.triage.reply': 'Leads, support, candidates and personal mail',
  'app.starters.triage.locked': 'Money, anger, the press, the law or a child',
  'app.starters.triage.change': 'Change how much it does',
  'app.starters.triage.off.title': 'Off: the AI is switched off',
  'app.starters.triage.off.body':
    '{name} switched it off at {time}. Mail lands unsorted, and nothing is drafted. Every send is still checked.',
  'app.starters.triage.off.action': 'Open The AI',
  'app.starters.triage.off.only': 'Only {name} switches it on.',
  'app.starters.value.alone': 'Alone: filed by itself',
  'app.starters.value.suggest': 'Suggest: a draft for you to send',
  'app.starters.value.ask': 'Ask first: a reply waits for your tap',
  'app.starters.value.off': 'Off: left for you',
  'app.starters.value.locked': 'A draft at most: always yours to send',
  'app.starters.value.but': '{kind}: {setting}',

  'app.starters.check.did': 'So far',
  'app.starters.check.line': '{checked} checked · {skipped} skipped · {held} held',
  'app.starters.check.help':
    'Skipped: they hadn’t agreed, or asked you to stop. Held: a word was missing, and its flow says which.',
  'app.starters.check.none': 'Nothing has been sent yet',
  'app.starters.check.noneHelp': 'It checks your first send, and every one after. It’s free.',
  'app.starters.check.rows': 'What it checks',
  'app.starters.check.consent': 'Only people who agreed to the topic',
  'app.starters.check.unsubscribe': 'An unsubscribe link in every marketing email',
  'app.starters.check.postal': 'Your postal address in every marketing email',
  'app.starters.check.quiet': 'Nothing between {start} and {end} their time',
  'app.starters.check.weekly':
    '{n, plural, one {At most # email a week to one person} other {At most # emails a week to one person}}',
  'app.starters.check.spam': 'Nothing that reads like spam',
  'app.starters.check.cost': 'The cost, shown before anything goes',
  'app.starters.check.law': 'The law: always on',
  'app.starters.check.always': 'Always on',
  'app.starters.check.yours': 'Yours to set: fewer is stricter',
  'app.starters.check.change': 'Change',

  'app.home.starters.on': 'Your inbox is being sorted, and every send is checked.',
  'app.home.starters.week':
    'Your inbox is being sorted: {n, plural, one {# message} other {# messages}} this week. Every send is checked.',
  'app.home.starters.off':
    'The AI is off, so your inbox isn’t being sorted. Every send is still checked.',
  'app.home.starters.see': 'See how',
  'app.home.starters.turnOn': 'Turn it on',

  'app.welcome.cost':
    'At most {count, plural, one {# email} other {# emails}} a person: about {each} for each person, from your balance of {balance}.',
  'app.welcome.takeover':
    'Your flow “{flow}” sends one welcome to the same people. Turning this on turns that flow off, so nobody gets two.',
  'app.welcome.tookOver': '“{flow}” is off now: this series took over from it.',
  'app.welcome.hint': 'Starts with the next sign-up · nothing goes now',
  'app.welcome.emails': 'Each email',
  'app.welcome.when.mail-1': 'Email 1 · when they sign up',
  'app.welcome.when.mail-2': 'Email 2 · two days later',
  'app.welcome.when.mail-3': 'Email 3 · a week after they sign up',
  'app.welcome.numbers': '{sent} sent · {opened} opened',
  'app.welcome.neverOpened': '{names} never opened the first, so they get no more.',
  'app.welcome.notAgreed':
    '{n, plural, one {# more signed up without a yes to product updates: counted, never emailed.} other {# more signed up without a yes to product updates: counted, never emailed.}}',
  'app.welcome.next': 'Next to go',
  'app.welcome.nextCost':
    '{count, plural, one {# email} other {# emails}}: {cost}, from your balance of {balance}. Each is checked first.',
  'app.welcome.what': 'Email {n} · {time} their time',
  'app.welcome.ifOpened': 'Email {n} · {time} their time, if they open the last one',
  'app.welcome.quiet': 'Waits for 8 AM: it came due in their quiet hours',
  'app.welcome.short.title': 'Waiting for money',
  'app.welcome.short.body':
    'Your balance is {balance}. The next {count, plural, one {# email waits} other {# emails wait}} whole, and {count, plural, one {goes} other {go}} once you add money. Nobody is skipped.',
  'app.welcome.short.action': 'Add money',
  'app.welcome.short.only': 'Only {name} adds money.',
  'app.welcome.need.title': 'Your product doesn’t send sign-ups yet',
  'app.welcome.need.body':
    'The series starts when Lumen Notes tells Reach someone signed up. Connect it once, then turn this on.',
  'app.welcome.need.action': 'Connect your product',
  'app.welcome.atMost': 'at most {cost}',
  'app.welcome.openPlaybook': 'Open welcome playbook',
  'app.welcome.openReply': 'See reply',
  'app.welcome.short.owner': 'Only the workspace owner adds money.',
  'app.welcome.product':
    'The series starts when {product} tells Reach someone signed up. Connect it once, then turn this on.',
  'app.welcome.row.need': 'Needs sign-ups',

  'prototype.group.starters': 'Starter playbooks and the welcome series',
  'prototype.state.startersList': 'Starters: the two on from the first day',
  'prototype.state.startersNone': 'Starters: before any mail',
  'prototype.state.startersTriage': 'Starters: Inbox triage this week',
  'prototype.state.startersTriageOff': 'Starters: the AI switched off',
  'prototype.state.startersCheck': 'Starters: Check before send',
  'prototype.state.startersSam': 'Starters: as Sam sees them',
  'prototype.state.startersHome': 'Starters: Home, your inbox is being sorted',
  'prototype.state.welcomeReady': 'Welcome series: before it is on',
  'prototype.state.welcomeEmail': 'Welcome series: setting up an email',
  'prototype.state.welcomeOn': 'Welcome series: just turned on',
  'prototype.state.welcomeWeek': 'Welcome series: a week on',
  'prototype.state.welcomeShort': 'Welcome series: waiting for money',
  'prototype.state.welcomeSam': 'Welcome series: waiting for money, as Sam sees it',
  'prototype.state.welcomeOff': 'Welcome series: paused, people waiting',
  'prototype.state.welcomeCannot': 'Welcome series: no sign-ups from her product',

  'prototype.jStarters': 'Maya reads the two playbooks that were on from the first day',
  'prototype.jStarters.home': 'Home says her inbox is being sorted, and every send is checked.',
  'prototype.jStarters.list': 'Playbooks: the two starters run, each with what it did.',
  'prototype.jStarters.triage':
    'Inbox triage: what it sorted this week and what it cost, and how much it does for each kind.',
  'prototype.jStarters.check':
    'Check before send: what it checked, and every check; the law’s are always on.',
  'prototype.jStarters.limit': 'She lowers the weekly limit, which makes it stricter.',
  'prototype.jStarters.back': 'The check now says three.',
  'prototype.jStarters.off': 'She switches the AI off: Inbox triage says it is off, and why.',
  'prototype.jStarters.homeOff': 'Home says so too. Every send is still checked.',
  'prototype.jStarters.sam': 'Sam sees the same, and who changes it.',

  'prototype.jWelcome': 'Maya turns on the welcome series',
  'prototype.jWelcome.list': 'The welcome series leads the playbooks ready to turn on.',
  'prototype.jWelcome.open':
    'Each email and its timing, written from her site, who it reaches and what a person costs.',
  'prototype.jWelcome.email': 'She reads the second email whole, and could change any word.',
  'prototype.jWelcome.on':
    'She turns it on. Nothing has gone, and her old welcome flow is off so nobody gets two.',
  'prototype.jWelcome.week':
    'A week on: each email’s numbers, who never opened, and who is next by name.',
  'prototype.jWelcome.flow': 'Its numbers open the flow it runs as, with who is in it.',
  'prototype.jWelcome.off': 'She pauses it: nobody new gets in, and everyone partway waits.',
  'prototype.jWelcome.spanish': 'The same series, in Spanish.',
} satisfies Record<string, string>;
