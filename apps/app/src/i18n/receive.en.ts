/** Her own domain receives (C-101): where mail comes in, its record, a provider it leaves, and the rest. */
export default {
  'app.domain.purpose.receive': 'Brings your mail to Reach',
  'app.domain.priority': 'Priority {n}',
  'app.domain.sendReady': 'Sending is ready.',
  'app.domain.receive.title': 'Receive mail here',
  'app.domain.receive.why':
    'Mail to your addresses comes straight to Reach, with no forwarding. Receiving is free.',
  'app.domain.receive.choose': 'Where mail comes in',
  'app.domain.receive.mark.recommended': 'Recommended',
  'app.domain.receive.mark.soon': 'Coming soon',
  'app.domain.receive.way.domain': 'All of {domain}',
  'app.domain.receive.way.domain.new': 'For a new domain: mail to every address on it comes here.',
  'app.domain.receive.way.domain.moves': 'Every address on it comes here, and leaves {provider}.',
  'app.domain.receive.way.subdomain': 'A subdomain',
  'app.domain.receive.way.subdomain.sub':
    'Your addresses become {example}. You still send from {domain}, and replies come here.',
  'app.domain.receive.way.subdomain.today':
    'Addresses become {example}, and replies come here. You send from {domain} as now; it stays at {provider}.',
  'app.domain.receive.way.keep': 'Keep {provider} for some inboxes',
  'app.domain.receive.way.keep.sub': 'Some addresses stay at {provider}, the rest come here.',
  'app.domain.receive.sub': 'Subdomain',
  'app.domain.receive.subHelp': 'Mail to any address ending in @{host} comes here.',
  'app.domain.receive.subError':
    'Use one plain name, such as help. Not one your sending records use.',
  'app.domain.receive.start': 'Show me the record',
  'app.domain.receive.today.title': '{domain} gets its mail at {provider} today',
  'app.domain.receive.today.body':
    'Nothing changes until you add a record. Pick how mail should come in.',
  'app.domain.receive.warn.title': 'Mail will stop going to {provider}',
  'app.domain.receive.warn.body':
    'Once you replace its record, every address on {domain} comes here, not to {provider}. Nothing has changed yet.',
  'app.domain.receive.confirm': 'Yes, show me the record',
  'app.domain.receive.other': 'Pick another way',
  'app.domain.receive.picked.domain': 'Receiving all of {domain}',
  'app.domain.receive.picked.subdomain': 'Receiving {host} only',
  'app.domain.receive.change': 'Change',
  'app.domain.receive.record': 'Add this record where you manage {domain}. Copy it exactly.',
  // A provider may have several mail records (older Google Workspace five, Zoho three): all replaced.
  'app.domain.receive.replace':
    "Where you manage {domain}, replace {provider}'s {count, plural, one {mail record} other {# mail records}} with this one. Delete {count, plural, one {theirs} other {all of them}}: while {count, plural, one {it is} other {any is}} there, mail keeps going to {provider}.",
  'app.domain.receive.undo':
    "Keep a copy of {provider}'s {count, plural, one {record} other {# records}}. To undo, put {count, plural, one {it} other {them}} back in place of Reach's, and mail goes back to {provider} within an hour.",
  'app.domain.receive.undoName': "Copy the name of {provider}'s record",
  'app.domain.receive.undoValue': "Copy the value of {provider}'s record",
  'app.domain.receive.undoNameN': "Copy the name of {provider}'s record {n}",
  'app.domain.receive.undoValueN': "Copy the value of {provider}'s record {n}",
  'app.domain.receive.rootTip':
    'Some providers want @ as the name, for {domain} itself. If yours does, enter @.',
  'app.domain.receive.waiting.title': "We haven't seen it yet",
  'app.domain.receive.waiting.body':
    "That's normal. It can take up to an hour. Until then, mail keeps going where it goes now.",
  // Within the hour, what is still seen is not "wrong": a record just deleted can still be cached.
  'app.domain.receive.waiting.still':
    "We still see {found} at {host}. If you've just deleted {count, plural, one {it} other {them}}, give it up to an hour.",
  'app.domain.receive.wrong.title': "This record isn't right yet",
  'app.domain.receive.wrong.body':
    'After an hour, {host} still points to {found}. Delete that record, then paste this one exactly as it is.',
  'app.domain.receive.wrong.provider':
    "{host} still has {provider}'s {count, plural, one {record} other {records}} ({found}), so mail goes there first. Delete {count, plural, one {it} other {them}}, and keep only this one.",
  'app.domain.receive.on.title': 'Mail to {host} now comes here',
  'app.domain.receive.on.body': 'Each address lands where it belongs.',
  'app.domain.receive.on.subdomain':
    'Each address lands where it belongs. You still send from {domain}, and replies come here.',
  'app.domain.receive.stop':
    'To stop, delete this record where you manage {domain}. Mail to {host} then goes back to the sender.',
  'app.domain.receive.to.shared': 'Shared',
  'app.domain.receive.to.back': 'Back to the sender',
  'app.domain.receive.anyOther': 'Any other address',
  'app.domain.receive.catchAll': 'Catch everything else',
  'app.domain.receive.catchAll.off':
    "Off: mail to an address nobody made, like {example}, goes back to the sender with a note that it doesn't exist.",
  'app.domain.receive.catchAll.on':
    'On: mail to an address nobody made, like {example}, lands in Shared for the team.',
  'prototype.state.domainReceives': 'Domain: receiving its mail',
  'prototype.state.domainReceivesPending': 'Domain: a receiving record to add',
  'prototype.state.domainReceivesCatchAll': 'Domain: receiving, and catching everything else',
  'prototype.state.domainReceivesElsewhere': 'Domain: already gets mail at Google Workspace',
  'prototype.state.domainReceivesMove': 'Domain: before mail leaves Google Workspace',
  'prototype.state.domainReceivesReplace': "Domain: replacing Google Workspace's record",
  'prototype.state.domainReceivesMoved': 'Domain: moved from Google Workspace, receiving',
  'prototype.state.domainReceivesSubdomain': 'Domain: receiving on a subdomain',
  'prototype.state.domainReceivesWrong': 'Domain: receiving record wrong after an hour',
} satisfies Record<string, string>;
