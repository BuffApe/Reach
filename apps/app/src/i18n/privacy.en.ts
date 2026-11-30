/**
 * Privacy, in More › Settings (C-042): a copy of the workspace, what Reach holds about one person,
 * forgetting them with what it can't reach and what is kept, and the requests with who
 * on the team asked.
 */
export default {
  'app.more.privacy': 'Privacy',
  'app.more.privacyHelp': 'A copy of your data, and forgetting people who ask',
  'app.privacy.title': 'Privacy',
  // Who asked, when BuffCore's team list has no name for them.
  'app.privacy.someone': 'Someone',
  'app.privacy.body': 'What Reach keeps, and how to take a copy of it or erase it.',
  'app.privacy.workspace': 'Your workspace',
  'app.privacy.workspace.what':
    'One file of your people, conversations, updates, what the AI knows and your balance’s history. Today: {people, plural, one {# person} other {# people}} and {conversations, plural, one {# conversation} other {# conversations}}.',
  // A copy, of the workspace or of one person: BuffCore's export, as each state says it.
  'app.privacy.copy.make': 'Make a copy',
  'app.privacy.copy.waiting':
    'Making it now. This can take up to an hour; we’ll email {email} when it’s ready.',
  'app.privacy.copy.ready': 'Ready until {date}',
  'app.privacy.copy.size': '{unit, select, kb {{n} KB} other {{n} MB}}',
  'app.privacy.copy.meta': '{size}, one ZIP file, made {date}',
  // BuffCore's export request does not say how big the file is, so a ready copy says only what it can.
  'app.privacy.copy.metaNoSize': 'One ZIP file, made {date}',
  'app.privacy.copy.download': 'Download',
  'app.privacy.copy.expired': 'The download ended on {date}. Make a new copy when you need one.',
  'app.privacy.copy.forgot':
    'This copy ended on {date}, when someone in it was forgotten. Make a new copy when you need one.',
  'app.privacy.copy.again': 'Make a new copy',
  'app.privacy.copy.failed': 'That copy didn’t finish. Nothing changed. Try again?',
  'app.privacy.copy.retry': 'Try again',
  'app.privacy.copy.who': 'Only {first} can download it, as the owner.',
  'app.privacy.copy.staff':
    'Reach’s staff can also open it from Reach’s console, and every opening is recorded.',
  // BuffCore asks for a sign-in in the last 10 minutes before a copy or a forget.
  'app.privacy.signIn': 'Sign in again first, so we know it’s you.',
  'app.privacy.signInAction': 'Sign in again',
  'app.privacy.asks': 'When someone asks',
  'app.privacy.asks.body':
    'Anyone you’ve been in touch with can ask for what Reach holds about them, or to be forgotten.',
  'app.privacy.asks.find': 'Find the person',
  'app.privacy.kept': 'A forget keeps a code of each address, so they’re never messaged again.',
  'app.privacy.ownerOnly':
    'Copies and forgetting are {first}’s to do, as the owner. To pass a request on, mention {first} in a note on their conversation.',
  // The requests, newest first: who on the team asked, when, and where each stands.
  'app.privacy.log': 'Requests',
  'app.privacy.log.none':
    'Nothing yet. Every copy and every forget is listed here, with who on the team asked.',
  'app.privacy.log.workspace': 'A copy of the workspace',
  'app.privacy.log.copy': '{name}’s copy',
  'app.privacy.log.copyNameless': 'A copy for someone since forgotten',
  'app.privacy.log.forgetting': 'Forgetting {name}',
  'app.privacy.log.kept': '{name}',
  'app.privacy.log.forgotten': 'Someone forgotten',
  'app.privacy.log.meta': '{who} · {date}',
  'app.privacy.log.removed':
    '{who} · {date} · {count, plural, one {# thing removed} other {# things removed}}',
  'app.privacy.status.making': 'Making it',
  'app.privacy.status.ready': 'Ready',
  'app.privacy.status.expired': 'Ended',
  'app.privacy.status.failed': 'Didn’t finish',
  'app.privacy.status.hold': 'On {date}',
  'app.privacy.status.done': 'Done',
  'app.privacy.status.cancelled': 'Kept',
  'app.privacy.status.retry': 'Trying again',
  // The proof: only what it can prove.
  'app.privacy.proof.title': 'What was removed',
  'app.privacy.proof.body':
    '{who} asked for it on {asked}. On {done}, Reach erased these, and their name with them:',
  'app.privacy.proof.copies': 'Copies it ended',
  'app.privacy.proof.copies.value': '{n, number}',
  'app.privacy.proof.kept':
    'Kept: a code of each of their addresses, so they’re never messaged again. It can only match an address it’s given.',
  'app.privacy.proof.limits':
    'Out of its reach: copies downloaded before {done}; backups, for up to {days} more days; and records Reach keeps with no name, such as what was sent and what the AI cost.',
  // Finding the person who asked.
  'app.privacy.find.title': 'Find the person',
  'app.privacy.find.body': 'By name or address. Then forget them if they ask.',
  'app.privacy.find.search': 'Name or email',
  'app.privacy.find.none':
    'Nobody by that name or address. Someone already forgotten can’t be found.',
  // One person: what Reach holds, and forgetting them.
  'app.privacy.holds': 'What Reach holds about {first}',
  'app.privacy.part.record': 'Record',
  'app.privacy.part.record.name': 'Name',
  'app.privacy.part.record.addresses': '{n, plural, one {# address} other {# addresses}}',
  'app.privacy.part.record.tags': '{n, plural, one {# tag} other {# tags}}',
  'app.privacy.part.record.origin': 'where they came from',
  'app.privacy.part.consent': 'Agreed to',
  'app.privacy.part.consent.value': '{n, plural, one {# answer} other {# answers}}',
  'app.privacy.part.conversations': 'Conversations',
  'app.privacy.part.conversations.value':
    '{n, plural, one {# conversation} other {# conversations}}, {m, plural, one {# message} other {# messages}}',
  'app.privacy.part.notes': 'The team’s notes',
  'app.privacy.part.notes.value': '{n, plural, one {# note} other {# notes}}',
  'app.privacy.part.sends': 'Emails we sent',
  'app.privacy.part.sends.value': '{n, plural, one {# email} other {# emails}}',
  'app.privacy.part.memories': 'AI remembers',
  'app.privacy.part.memories.value': '{n, plural, one {# thing} other {# things}}',
  'app.privacy.part.ai': 'AI did',
  'app.privacy.part.ai.value': '{n, plural, one {# draft or sort} other {# drafts and sorts}}',
  'app.privacy.part.suggestions': 'AI suggested',
  'app.privacy.part.suggestions.value':
    '{n, plural, one {# suggestion, with its reason} other {# suggestions, with their reasons}}',
  'app.privacy.person.forget': 'Forget them',
  'app.privacy.person.forget.body':
    'What’s above is erased from Reach {days, plural, one {# day} other {# days}} after you ask. A code of each of their addresses stays, so they’re never messaged again.',
  'app.privacy.person.forget.action': 'Forget {first}',
  // The sheet, in about six lines: the day, what stops now, what a forget can't reach.
  'app.privacy.forget.title': 'Forget {name}?',
  'app.privacy.forget.day': '{first} is erased from Reach on {date}.',
  'app.privacy.forget.dayCopy':
    '{first} is erased from Reach on {date}, and any copy still ready ends.',
  'app.privacy.forget.now':
    'Updates and flows stop now, and {first} leaves People. Until then, you can keep them.',
  'app.privacy.forget.limits':
    'A forget can’t reach copies already downloaded, backups, for up to {days} more days, or records Reach keeps with no name, such as what was sent and what the AI cost.',
  'app.privacy.forget.confirm': 'Forget {first}',
  'app.privacy.forget.signIn': 'Sign in, then forget',
  'app.privacy.forget.cancel': 'Not now',
  'app.privacy.forget.failed': 'That didn’t go through. Nothing was forgotten. Try again?',
  'app.privacy.hold.title': 'Forgetting {first}',
  'app.privacy.hold.body':
    '{first} is out of People, and updates and flows have stopped. Erased from Reach on {date}.',
  'app.privacy.hold.tell':
    'A reply in their conversation still reaches {first} until then, if you want to tell them.',
  'app.privacy.hold.keep': 'Keep {first}',
  // The prototype's panel: its states and journeys.
  'prototype.group.privacy': 'Privacy',
  'prototype.state.privacy': 'Privacy: nothing asked yet',
  'prototype.state.privacyMaking': 'Privacy: a copy being made',
  'prototype.state.privacyReady': 'Privacy: the copy is ready',
  'prototype.state.privacyExpired': 'Privacy: the download ended',
  'prototype.state.privacyFailed': 'Privacy: the copy didn’t finish',
  'prototype.state.privacySignIn': 'Privacy: sign in again first',
  'prototype.state.privacyFind': 'Privacy: finding the person',
  'prototype.state.privacyPerson': 'Privacy: what Reach holds about Lena',
  'prototype.state.privacyForget': 'Privacy: forget Lena?',
  'prototype.state.privacyForgetting': 'Privacy: forgetting Lena, a week to keep her',
  'prototype.state.privacyForgotten': 'Privacy: Lena forgotten, with the proof',
  'prototype.state.privacyTeammate': 'Privacy: as Sam, a teammate',
  'prototype.jPrivacyForget': 'Someone asks to be forgotten',
  'prototype.jPrivacyForget.open':
    'Lena wrote: she took another job and asks to be forgotten. Maya opens More › Privacy.',
  'prototype.jPrivacyForget.find': 'She finds Lena by name.',
  'prototype.jPrivacyForget.holds': 'What Reach holds about Lena, part by part.',
  'prototype.jPrivacyForget.ask':
    'Forget Lena? The day, what stops now, and what a forget can’t reach.',
  'prototype.jPrivacyForget.hold':
    'Lena is out of People at once; a reply still reaches her, and she can be kept for a week.',
  'prototype.jPrivacyForget.ran':
    'A week later it has run: any ready copy ended, and the list keeps a count, not her name.',
  'prototype.jPrivacyForget.proof':
    'The proof: what Reach erased, the one code kept, and what was out of its reach.',
  'prototype.jPrivacyKeep': 'Keep someone after all',
  'prototype.jPrivacyKeep.hold': 'Maya asked to forget Lena; she is out of People.',
  'prototype.jPrivacyKeep.kept': 'Lena asked to stay after all: Keep Lena puts her back.',
  'prototype.jPrivacyKeep.listed': 'Requests says Lena Haugen is kept, and she is back in People.',
  'prototype.jPrivacyCopy': 'A copy of your workspace',
  'prototype.jPrivacyCopy.ask': 'Maya asks for a copy of her workspace.',
  'prototype.jPrivacyCopy.making': 'It is being made; an email says when it is ready.',
  'prototype.jPrivacyCopy.ready': 'Ready: only Maya can download it, for a week.',
  'prototype.jPrivacyCopy.ended': 'A week later the download has ended; a new copy is one tap.',
} satisfies Record<string, string>;
