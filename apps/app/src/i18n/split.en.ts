/**
 * Keep Google Workspace, Microsoft 365 or Zoho for some inboxes (C-117): which addresses stay
 * there, what keeping means, the map of where each lands, the provider's steps one at a time (the
 * route first, freeing up last), the test mail through its route, and the undo.
 */
export default {
  'app.split.kept': 'Which addresses keep their inbox at {provider}?',
  'app.split.kept.help': 'Tick the ones that stay there.',
  'app.split.kept.stays': '{address} stays at {provider}',
  'app.split.kept.means':
    "Mail to {kept} stays at {provider} and won't show here. Replies to what you send from {count, plural, one {it} other {them}} go there too.",
  'app.split.shared': 'Shared',
  // Look C's map: what comes to Reach, and what stays at the provider with every other address.
  'app.split.map.reach': 'Reach',
  // The map names the provider short, as the comp's map does ("Google").
  'app.split.map.google': 'Google',
  'app.split.map.microsoft': 'Microsoft',
  'app.split.map.zoho': 'Zoho',
  'app.split.map.rest': '{count, plural, =0 {Any other address} other {{kept} and the rest}}',
  'app.split.why':
    '{provider} passes mail for the addresses you bring here on to Reach. Receiving is free.',
  'app.split.today':
    'Nothing changes until you follow the steps of a way. Pick how mail should come in.',
  'app.split.way': 'Some inboxes stay at {provider}; the addresses you pick come here.',
  'app.split.start': 'Show me the steps',
  'app.split.picked': 'Keeping {provider} for some inboxes',
  'app.split.open': 'Open step {n}: {title}',
  'app.split.after': 'Step {n}: {title}, after the test mail',
  'app.split.afterTest': 'After the test',
  'app.split.next': 'Next step',
  'app.split.copyHost': 'Copy the host',
  'app.split.copyPattern': 'Copy the pattern',
  'app.split.copyList': 'Copy the addresses',
  'app.split.still':
    '{count, plural, one {Until the last step, {coming} keeps getting its mail at {provider}.} other {Until the last step, {coming} keep getting their mail at {provider}.}}',
  // Microsoft's rule redirects as soon as it is saved, so its mail moves at that step, not the last.
  'app.split.still.microsoft':
    'Mail to {coming} comes to Reach as soon as you save the rule in step {rule}. Add the connector first, then send the test right after.',
  // Each provider's steps, the route first: the host (Microsoft: a connector), then what it sends.
  'app.split.google.host': 'Add Reach as a mail server',
  'app.split.google.host.body':
    "In Google's Admin console, open Apps › Google Workspace › Gmail › Hosts. Choose Add route, name it Reach, paste this host and use port 25.",
  'app.split.google.route': 'Send {coming} to Reach',
  'app.split.google.route.body':
    'In Gmail › Routing, add a setting for Inbound mail. Change its route to Reach and tick only Unrecognized / Catch-all. Under Envelope filter, choose Only affect specific envelope recipients, then Pattern match, paste this pattern and save.',
  'app.split.microsoft.host': 'Add a connector to Reach',
  'app.split.microsoft.host.body':
    "In the Exchange admin center, open Mail flow › Connectors and add one from Office 365 to your organization's email server, named Reach. Use it only when a rule sends mail to it, and paste this host as its smart host.",
  'app.split.microsoft.route': 'Send {coming} to it',
  'app.split.microsoft.route.body':
    'In Mail flow › Rules, add a rule named Reach: if the recipient address matches this pattern, redirect the message to the Reach connector.',
  'app.split.microsoft.relay':
    '{count, plural, one {Let Microsoft pass it on} other {Let Microsoft pass them on}}',
  'app.split.microsoft.relay.body':
    'In Mail flow › Accepted domains, open {domain}, choose Internal relay and save. The inboxes Microsoft has keep their mail.',
  'app.split.zoho.host': 'Add Reach as a mail server',
  'app.split.zoho.host.body':
    "In Zoho Mail's admin console, open Email routing and add {domain}. Paste this host and use port 25.",
  'app.split.zoho.route': 'Send {coming} to Reach',
  'app.split.zoho.route.body': 'In that route, pass on only these addresses, and save.',
  // Last, once the test came through: nothing bounces, since the route already takes them. Removing
  // an inbox at the provider deletes the mail in it, so it says so before she does.
  'app.split.free': 'Free up {coming}',
  'app.split.free.body':
    "{count, plural, one {If {coming} is a group or an alias at {provider}, remove it there. If it's an inbox, removing it deletes the mail in it, so export that mail first. Mail to it comes here as soon as you do.} other {If {coming} are groups or aliases at {provider}, remove them there. If one is an inbox, removing it deletes the mail in it, so export that mail first. Mail to them comes here as soon as you do.}}",
  'app.split.free.body.microsoft':
    "{count, plural, one {Mail to {coming} already comes here, by the rule in step {rule}. You can now remove it at {provider}: if it's an inbox, removing it deletes the mail in it, so export that mail first.} other {Mail to {coming} already comes here, by the rule in step {rule}. You can now remove them at {provider}: if one is an inbox, removing it deletes the mail in it, so export that mail first.}}",
  'app.split.then':
    'Then send a test mail. It goes to an address nobody has, so only this route can bring it here.',
  'app.split.held':
    "The test mail can go once your domain's records are found: Reach takes mail only for a domain it found. Check them first.",
  'app.split.send': 'Send a test mail',
  'app.split.sendAgain': 'Send another test mail',
  'app.split.look': 'Check again',
  'app.split.freed': "{count, plural, one {I've freed it up} other {I've freed them up}}",
  'app.split.waiting.title': 'Waiting for the test mail',
  'app.split.waiting.body':
    'We sent it to {test}. It usually comes through {provider} in a minute; after a change there, it can take up to an hour.',
  'app.split.waiting.yet':
    "It isn't here yet. After a change at {provider}, it can take up to an hour: check again in a while.",
  'app.split.failed.title': "The test mail didn't arrive",
  'app.split.failed.returned':
    "{provider} sent it back as an unknown address, so it isn't passing mail on yet. The fix is in step {n}.",
  'app.split.failed.silent':
    'Nothing arrived within the hour, and nothing came back, so the host is likely mistyped. The fix is in step {n}.',
  // What the step doesn't already say: the provider's own hour, or that the host must be exact.
  'app.split.fix.google.returned':
    "If it's saved, Google can take up to an hour to apply it. Send another then.",
  'app.split.fix.google.silent': 'The Reach host must be exactly this one, with port 25.',
  'app.split.fix.microsoft.returned':
    'If {domain} is on Internal relay already, Microsoft can take up to an hour to apply it. Send another then.',
  'app.split.fix.microsoft.silent':
    "The connector's smart host must be exactly this one, and the connector turned on. Until it is, mail to {coming} doesn't come through.",
  'app.split.fix.zoho.returned':
    "If it's saved, Zoho can take up to an hour to apply it. Send another then.",
  'app.split.fix.zoho.silent': "The route's host must be exactly this one, with port 25.",
  'app.split.came': 'The test mail came through {provider}',
  // Before anything is freed up: what she did at the provider, and nothing else to put back.
  'app.split.undoLine.google':
    'To undo, delete the Reach setting in Gmail › Routing, and the Reach host.',
  'app.split.undoLine.microsoft':
    'To undo, set {domain} back to Authoritative, then delete the Reach rule and connector.',
  'app.split.undoLine.zoho': "To undo, delete the Reach route in Zoho's Email routing.",
  'app.split.on.title': 'Mail to {coming} now comes here from {provider}',
  'app.split.on.more': 'To bring another address here, add it to the route at {provider} too.',
  'app.split.undo': 'Undo',
  // The addresses go back first, so none bounces; then everything done at the provider.
  'app.split.undo.google':
    "{count, plural, one {If you've freed up {coming}, add it back at Google Workspace first, or its mail goes back to the sender.} other {If you've freed up {coming}, add them back at Google Workspace first, or their mail goes back to the sender.}} Then delete the Reach setting in Gmail › Routing, and the Reach host. Every address then stays at Google Workspace.",
  'app.split.undo.microsoft':
    "{count, plural, one {If you've freed up {coming}, add it back at Microsoft 365 first, or its mail goes back to the sender.} other {If you've freed up {coming}, add them back at Microsoft 365 first, or their mail goes back to the sender.}} Then set {domain} back to Authoritative, and delete the Reach rule and connector. Every address then stays at Microsoft 365.",
  'app.split.undo.zoho':
    "{count, plural, one {If you've freed up {coming}, add it back at Zoho Mail first, or its mail goes back to the sender.} other {If you've freed up {coming}, add them back at Zoho Mail first, or their mail goes back to the sender.}} Then delete the Reach route in Email routing. Every address then stays at Zoho Mail.",
  'app.split.removed': "I've undone it",
  'app.split.keep': 'Keep it',
  'app.split.records': 'See the records',
  'prototype.state.splitChoice': 'Domain: keep Google Workspace for some inboxes',
  'prototype.state.splitSteps': 'Domain: Google Workspace, its steps',
  'prototype.state.splitWaiting': 'Domain: waiting for the test mail',
  'prototype.state.splitFailed': "Domain: the test mail didn't arrive",
  'prototype.state.splitFree': 'Domain: the test came through, the addresses to free up',
  'prototype.state.splitOn': 'Domain: maya@ and sam@ at Google Workspace, the shared ones here',
  'prototype.state.splitMicrosoft': 'Domain: Microsoft 365, its steps',
  'prototype.state.splitMicrosoftFailed': 'Domain: Microsoft 365, the test mail lost',
  'prototype.state.splitMicrosoftReturned': 'Domain: Microsoft 365, the test mail sent back',
  'prototype.state.splitZoho': 'Domain: Zoho Mail, its steps',
  'prototype.state.splitZohoFailed': 'Domain: Zoho Mail, the test mail lost',
  'prototype.jSplit': 'Keep Google Workspace for some inboxes',
  'prototype.jSplit.choose': 'Google keeps maya@ and sam@; hello@ and support@ come here.',
  'prototype.jSplit.host': 'Step 1: Reach as a mail server, with the host to paste.',
  'prototype.jSplit.route': 'Step 2: route only hello@ and support@ to Reach.',
  'prototype.jSplit.sent': 'A test mail goes out through the route.',
  'prototype.jSplit.failed': 'Google sent it back: step 2 opens with the fix.',
  'prototype.jSplit.again': 'Fixed, another test mail goes out.',
  'prototype.jSplit.free': 'It came through: now free up hello@ and support@.',
  'prototype.jSplit.works': 'Freed: where each address lands, and Undo.',
} satisfies Record<string, string>;
