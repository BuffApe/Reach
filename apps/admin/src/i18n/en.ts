/** reach's admin strings: the English source. */
import guards from './guards.en.ts';
import mail from './mail.en.ts';
import polish from './polish.en.ts';

export default {
  ...guards,
  ...polish,
  ...mail,
  // Workspaces in the console (C-128): Reach’s staff see every workspace.
  'admin.reach.workspaces.title': 'Workspaces',
  'admin.reach.workspaces.sub':
    '{count, plural, one {# workspace} other {# workspaces}} on Reach, newest activity or sign-up first',
  'admin.reach.workspaces.order': 'Newest activity or sign-up first',
  'admin.reach.workspaces.found':
    '{count, plural, one {# of {total, number} matches “{query}”} other {# of {total, number} match “{query}”}}',
  'admin.reach.workspaces.search': 'Search',
  'admin.reach.workspaces.search.hint': 'Name or owner’s email',
  'admin.reach.workspaces.loading': 'Reading the workspaces…',
  'admin.reach.workspaces.more': 'Show more',
  'admin.reach.workspaces.name': 'Workspace',
  'admin.reach.workspaces.owner': 'Owner',
  'admin.reach.workspaces.lines': 'Lines',
  'admin.reach.workspaces.balance': 'Balance',
  'admin.reach.workspaces.balance.low': 'Low',
  'admin.reach.workspaces.balance.empty': 'Empty',
  'admin.reach.workspaces.sent': 'Last sent',
  'admin.reach.workspaces.received': 'Last received',
  'admin.reach.workspaces.never': 'Not yet',
  'admin.reach.workspaces.joined': 'Joined {when}',
  'admin.reach.workspaces.none': 'No workspace matches “{query}”',
  'admin.reach.workspaces.empty.title': 'No workspaces yet',
  'admin.reach.workspaces.empty.body':
    'A workspace appears here as soon as someone signs up for Reach.',
  'admin.reach.workspace.lines.title': 'Lines',
  'admin.reach.workspace.lines.waiting':
    'Its domain, {domain}, isn’t ready yet, so its own addresses wait for it.',
  'admin.reach.workspace.lines.waitingSince':
    'Its domain, {domain}, has been waiting since {since}, so its own addresses wait for it.',
  'admin.reach.workspace.lines.address': 'Address',
  'admin.reach.workspace.lines.owner': 'Whose it is',
  'admin.reach.workspace.lines.owner.team': 'The team',
  'admin.reach.workspace.lines.purpose': 'What it is for',
  'admin.reach.workspace.lines.purpose.sales': 'Sales',
  'admin.reach.workspace.lines.purpose.support': 'Support',
  'admin.reach.workspace.lines.purpose.signups': 'Sign-ups',
  'admin.reach.workspace.lines.purpose.own': 'Personal',
  'admin.reach.workspace.lines.noShared': 'its shared address',
  'admin.reach.workspace.lines.status': 'Domain',
  'admin.reach.workspace.lines.status.ready': 'Ready',
  'admin.reach.workspace.lines.status.waiting': 'Waiting',
  'admin.reach.workspace.lines.empty.title': 'No addresses of its own yet',
  'admin.reach.workspace.lines.empty.body':
    'Until it connects a domain, it sends from Reach’s shared address, {shared}.',
  'admin.reach.workspace.balance.title': 'Balance',
  'admin.reach.workspace.balance.now': 'Now',
  'admin.reach.workspace.balance.starter': 'Starter credit',
  'admin.reach.workspace.balance.added': 'Added',
  'admin.reach.workspace.balance.spent': 'Spent',
  'admin.reach.workspace.balance.addedNone': 'None yet',
  // Said for sends that used it up and for money given back alike: the figures beside say which.
  'admin.reach.workspace.balance.nothingLeft':
    'Nothing is left, so it can’t send until money is added.',
  'admin.reach.workspace.balance.entries': 'Every entry, newest first',
  'admin.reach.workspace.balance.when': 'When',
  'admin.reach.workspace.balance.what': 'What',
  'admin.reach.workspace.balance.amount': 'Amount',
  'admin.reach.workspace.balance.free': 'Free',
  'admin.reach.workspace.balance.under': 'Under {amount} spent',
  'admin.reach.workspace.balance.what.starter': 'Starter credit',
  'admin.reach.workspace.balance.what.site': 'Reading its website',
  'admin.reach.workspace.balance.what.firstEmail': 'The first email, to the owner',
  'admin.reach.workspace.balance.what.update': 'An update',
  'admin.reach.workspace.balance.what.topup': 'Money added',
  'admin.reach.workspace.balance.what.sends': 'Emails',
  'admin.reach.workspace.balance.what.ai': 'The AI sorting and writing replies',
  'admin.reach.workspace.balance.what.draft': 'Writing an update with AI',
  'admin.reach.workspace.balance.what.ownSend': 'An email to its owner',
  'admin.reach.workspace.balance.what.emails':
    '{name}: {count, plural, one {{n} email} other {{n} emails}}',
  // Providers in the console (C-131): the services Reach depends on.
  'admin.reach.providers.title': 'Services Reach depends on',
  'admin.reach.providers.loading': 'Reading the services…',
  'admin.reach.providers.service': 'Service',
  'admin.reach.providers.provider': 'In use',
  'admin.reach.providers.state': 'State',
  'admin.reach.providers.state.off': 'Not set up',
  // Payments off on a server with no balances by design (Q16, C-144).
  'admin.reach.providers.state.unused': 'Not used on this server',
  'admin.reach.providers.mode': 'Mode',
  'admin.reach.providers.mode.test': 'Test',
  'admin.reach.providers.mode.live': 'Live',
  'admin.reach.providers.success': 'Last worked',
  'admin.reach.providers.none': '—',
  'admin.reach.providers.kind.email-out': 'Email out',
  'admin.reach.providers.kind.email-in': 'Email in',
  'admin.reach.providers.kind.payments': 'Payments',
  'admin.reach.providers.kind.ai': 'AI',
  'admin.reach.providers.seeErrors': 'See errors',
  'admin.reach.providers.checked': 'Checked {ago}.',
  'admin.reach.providers.down.email-out':
    'Email out is down, so founders’ emails aren’t going out.',
  'admin.reach.providers.down.email-in':
    'Email in is down, so replies aren’t reaching founders’ inboxes.',
  'admin.reach.providers.down.payments':
    'Payments are down, so money founders add isn’t reaching their balance.',
  'admin.reach.providers.down.ai':
    'The AI is down, so drafts, sorting and website reads have stopped.',
  'admin.reach.providers.degraded.email-out':
    'Email out is struggling, so some of founders’ emails aren’t going out.',
  'admin.reach.providers.degraded.email-in':
    'Email in is struggling, so some replies aren’t reaching founders’ inboxes.',
  'admin.reach.providers.degraded.ai':
    'The AI is struggling, so some drafts, sorting and website reads fail.',
  'admin.reach.providers.counts':
    'Last worked is the last email sent or received, Stripe event or AI call. Open a service for its Status line.',
  'admin.reach.providers.counts.noPayments':
    'Last worked is the last email sent or received, or the last AI call. Open a service for its Status line.',
  'admin.reach.providers.off.email-out':
    'Email out isn’t set up, so founders’ emails can’t go out.',
  'admin.reach.providers.off.email-in':
    'Email in isn’t set up, so replies can’t reach founders’ inboxes.',
  'admin.reach.providers.off.payments': 'Payments aren’t set up, so founders can’t add money.',
  // A server with no balances by design (Q16): no payments is how it runs, not a fault (C-144).
  'admin.reach.providers.off.payments.none':
    'This server has no balances, so it takes no payments. Whoever runs it pays its services.',
  'admin.reach.providers.off.ai':
    'The AI isn’t set up, so there are no drafts, sorting or website reads.',
  'admin.reach.providers.test.email-out':
    'Email out runs in test mode, so founders’ emails go only to the simulator.',
  'admin.reach.providers.test.payments':
    'Payments run in test mode, so money founders add isn’t real.',
  'admin.reach.providers.test.ai': 'The AI runs in test mode, so drafts and sorting are made up.',
  // Money in the console (C-129): top-ups, what Reach earns, refunds, and a refund's entry.
  'admin.reach.workspace.money.title': 'Money',
  'admin.reach.workspace.balance.refunded': 'Given back',
  'admin.reach.workspace.balance.what.refund': 'Money given back',
  'admin.reach.money.title': 'Money',
  'admin.reach.money.sub': 'Top-ups from every workspace, and what Reach earns on what they spend.',
  'admin.reach.money.period': 'Period',
  'admin.reach.money.period.month': 'This month',
  'admin.reach.money.period.week': 'Last 7 days',
  'admin.reach.money.period.last-month': 'Last month',
  'admin.reach.money.totals': '{from} to {to}',
  'admin.reach.money.zone': 'Days and times in {zone}.',
  'admin.reach.money.taken': 'Top-ups taken',
  'admin.reach.money.taken.paid':
    '{count, plural, =0 {None paid} one {{paid} paid in # top-up} other {{paid} paid in # top-ups}}',
  'admin.reach.money.taken.back':
    '{count, plural, one {{paid} paid in # top-up} other {{paid} paid in # top-ups}} · {back} given back',
  'admin.reach.money.cost': 'What sends cost Reach',
  'admin.reach.money.cost.detail': 'Workspaces spent {amount} on emails and website reads',
  'admin.reach.money.markup': 'Markup earned',
  'admin.reach.money.markup.detail': '{rate, number, percent} on top of what sends cost',
  'admin.reach.money.ownersOnly': 'Only an Owner can give money back.',
  'admin.reach.money.list': 'Top-ups',
  'admin.reach.money.when': 'When',
  'admin.reach.money.workspace': 'Workspace',
  'admin.reach.money.amount': 'Amount',
  'admin.reach.money.state': 'State',
  'admin.reach.money.state.paid': 'Paid',
  'admin.reach.money.state.failed': 'Failed',
  'admin.reach.money.state.refunded': 'Given back',
  'admin.reach.money.state.part': '{amount} given back',
  'admin.reach.money.state.waiting': 'Waiting on Stripe',
  'admin.reach.money.waitingFor': '{when} · {who} asked for {amount}',
  'admin.reach.money.declined.card-declined': 'Card declined',
  'admin.reach.money.declined.insufficient-funds': 'Not enough funds',
  'admin.reach.money.declined.expired-card': 'Card expired',
  'admin.reach.money.inStripe': 'in Stripe',
  'admin.reach.money.lostDispute': 'dispute lost',
  'admin.reach.money.beyond': 'Reach paid {amount} of it',
  'admin.reach.money.disputeFee': 'Reach paid a {fee} fee',
  'admin.reach.money.refundFailed':
    '{when} · {who}’s {amount} refund failed, so it’s back in the balance',
  'admin.reach.money.seeReceipt': 'Stripe’s receipt for {amount}',
  'admin.reach.money.seeWhy': 'Open the audit log',
  'admin.reach.money.refund': 'Refund',
  'admin.reach.money.refundUpTo': 'Refund up to {amount}',
  'admin.reach.money.nothingLeft': 'Nothing left',
  'admin.reach.money.empty': 'When a workspace adds money, it shows here.',
  'admin.reach.done.dismiss': 'Dismiss',
  'admin.reach.money.done':
    '{amount} is on its way back to {owner}’s card. {workspace}’s balance is now {balance}.',
  'admin.reach.money.refund.title': 'Give money back to {workspace}?',
  'admin.reach.money.payment': '{amount} paid {when}',
  'admin.reach.money.refund.amount': 'Amount in US dollars',
  'admin.reach.money.refund.upToLeft': 'Up to {amount}, what is left of the balance.',
  'admin.reach.money.refund.upToPaid': 'Up to {amount}, what this top-up paid.',
  'admin.reach.money.refund.tooMuch':
    'Only {left} is left of {workspace}’s balance, so no more than that can go back.',
  'admin.reach.money.refund.whyHint': 'What they asked for, in a line.',
  'admin.reach.money.refund.back':
    'All of the {paid} goes back to the card {owner} paid with, in 5 to 10 business days. Stripe emails {owner} a receipt.',
  'admin.reach.money.refund.backPart':
    '{amount} of the {paid} goes back to the card {owner} paid with, in 5 to 10 business days. Stripe emails {owner} a receipt.',
  'admin.reach.money.refund.balance': '{workspace}’s balance falls from {from} to {to}.',
  'admin.reach.money.refund.stops': '{workspace} can’t send until they add money again.',
  'admin.reach.money.refund.fee': 'Stripe keeps its {fee} fee on the payment, which Reach pays.',
  'admin.reach.money.refund.from': 'It goes back from the {paid}, to the card {owner} paid with.',
  'admin.reach.money.refund.unread': 'Type an amount, like {example}.',
  'admin.reach.money.refund.undo': 'A refund can’t be undone.',
  'admin.reach.money.refund.ok': 'Refund {amount}',
  'admin.reach.money.refused.title': 'Nothing went back',
  'admin.reach.money.refused.unsure.title': 'Stripe didn’t answer',
  'admin.reach.money.refused.nothing':
    'Nothing of the {paid} went back to {owner}’s card. {workspace}’s balance is still {balance}.',
  'admin.reach.money.refused.unsureAll':
    'Reach can’t tell yet if the {paid} went back to {owner}’s card. {workspace}’s balance stays {balance} until it can.',
  'admin.reach.money.refused.unsure':
    'Reach can’t tell yet if {amount} of the {paid} went back to {owner}’s card. {workspace}’s balance stays {balance} until it can.',
  'admin.reach.money.refused.already-refunded':
    'Stripe already gave this back, outside Reach. When Reach reads Stripe’s event, this row turns Given back and the balance falls to {after}.',
  'admin.reach.money.refused.disputed':
    '{owner}’s bank is disputing this payment, so Stripe can’t refund it. Answer the dispute in Stripe instead.',
  'admin.reach.money.refused.unavailable':
    'Trying again asks Stripe for this same refund, so it can’t go twice. Until Stripe answers, its row offers only this retry. If it still doesn’t, see Operations › Status.',
  'admin.reach.money.refused.wait':
    'Its row waits on Stripe and offers no new refund. Check it once Stripe answers, or see Operations › Status.',
  'admin.reach.money.refused.again': 'Try again: refund {amount}',
  'admin.reach.money.refused.close': 'Close',
  // Sending health (C-130).
  'admin.reach.sending.title': 'Sending',
  'admin.reach.sending.sub':
    'Each workspace’s last 7 days, worst first: what went, what bounced and what was marked as spam.',
  'admin.reach.sending.totals': 'The last 7 days, {from} to {to}',
  'admin.reach.sending.sent': 'Sent',
  'admin.reach.sending.sent.held':
    '{held, plural, =0 {None held by the gate} other {# more held by the gate}}',
  'admin.reach.sending.held': 'Held',
  'admin.reach.sending.bounced': 'Bounced',
  'admin.reach.sending.complained': 'Marked as spam',
  'admin.reach.sending.level': 'Amazon SES reviews at {level}',
  'admin.reach.sending.in': '{n, number} in {per, number}',
  'admin.reach.sending.few':
    'Under {min, number} sent in 7 days, only counts show: a bounce on a small list isn’t a signal.',
  'admin.reach.sending.workspace': 'Workspace',
  'admin.reach.sending.state': 'State',
  'admin.reach.sending.state.pausedStaff': 'Paused by Reach',
  'admin.reach.sending.state.pausedRule.bounced': 'Paused on bounces',
  'admin.reach.sending.state.pausedRule.complained': 'Paused on spam marks',
  'admin.reach.sending.state.near.bounced': 'Near the bounce level',
  'admin.reach.sending.state.near.complained': 'Near the spam level',
  'admin.reach.sending.state.over.bounced': 'Over the bounce level',
  'admin.reach.sending.state.over.complained': 'Over the spam level',
  'admin.reach.sending.empty': 'When a workspace sends, its week shows here, worst first.',
  'admin.reach.sending.failed': 'Reach couldn’t save it, so nothing changed. Try again.',
  'admin.reach.sending.pause.title': 'Pause sending for {workspace}?',
  'admin.reach.sending.pause.stops': 'Its updates wait, and its flows’ marketing emails.',
  'admin.reach.sending.pause.goes':
    'Texts, replies to one person, receipts and sign-in codes still go.',
  'admin.reach.sending.pause.waits':
    '{updates, plural, =0 {No update is due yet; any it schedules waits.} one {Waits: # update to {people, number} people, due {at}.} other {Waits: # updates to {people, number} people, the first due {at}.}}',
  'admin.reach.sending.pause.overRule':
    'Its team can resume the {rule, select, complained {spam rule’s} other {bounce rule’s}} pause from Results; this makes it Reach’s, which they can’t.',
  'admin.reach.sending.pause.told':
    '{owner} gets a push, and Home says Reach’s team paused sending; Write to us opens a mail to {support}.',
  'admin.reach.sending.pause.whyHint': 'What you saw, and what you asked the owner.',
  'admin.reach.sending.pause.undo':
    'Resume sending on this tab at any time. Its team can’t resume it; an Owner here can.',
  'admin.reach.sending.pause.ok': 'Pause sending',
  'admin.reach.sending.pause.asReach': 'Pause as Reach’s',
  'admin.reach.sending.resume.title': 'Resume sending for {workspace}?',
  'admin.reach.sending.resume.goes':
    '{updates, plural, =0 {Nothing waited; its flows’ marketing emails go again.} one {# update to {people, number} people, due {at}, goes now; then its flows’ marketing emails.} other {# updates to {people, number} people go now, in order, the first due {at}; then its flows’ marketing emails.}}',
  'admin.reach.sending.resume.stopped': 'Addresses that bounced or marked it as spam stay stopped.',
  'admin.reach.sending.resume.told': '{owner}’s Home stops saying sending is paused.',
  'admin.reach.sending.resume.whyHint': 'What changed: what the owner did, or what you checked.',
  'admin.reach.sending.resume.undo': 'What went can’t be called back. Pause again on this tab.',
  'admin.reach.sending.resume.ok': 'Resume sending',
  'admin.reach.workspace.sending.title': 'Sending',
  'admin.reach.workspace.sending.on': 'Its sending is on.',
  'admin.reach.workspace.sending.near.bounced':
    'Near the bounce level: {rate} of {limit}. Its sending is on.',
  'admin.reach.workspace.sending.near.complained':
    'Near the spam level: {rate} of {limit}. Its sending is on.',
  'admin.reach.workspace.sending.over.bounced':
    'Over the bounce level: {rate} of {limit}, and still sending.',
  'admin.reach.workspace.sending.over.complained':
    'Over the spam level: {rate} of {limit}, and still sending.',
  'admin.reach.workspace.sending.ownersOnly':
    'Only an Owner pauses or resumes a workspace’s sending.',
  'admin.reach.workspace.ownersOnly':
    '{tab, select, lines {Only an Owner reads a workspace’s lines.} balance {Only an Owner reads a workspace’s balance.} other {Only an Owner reads a workspace’s money.}}',
  'admin.reach.workspace.sending.pausedStaff': 'Paused by {who}, {when}',
  'admin.reach.workspace.sending.pausedRule.bounced': 'Paused by the bounce rule, {when}',
  'admin.reach.workspace.sending.pausedRule.complained': 'Paused by the spam rule, {when}',
  'admin.reach.workspace.sending.reason': '“{reason}”',
  'admin.reach.workspace.sending.ruleWhy.bounced': '{n} of {sent} bounced, above {level}.',
  'admin.reach.workspace.sending.ruleWhy.complained':
    '{n} of {sent} marked it as spam, above {level}.',
  'admin.reach.workspace.sending.pausedWhat':
    'Updates and flows’ marketing emails wait. Texts, replies to one person, receipts and sign-in codes still go.',
  'admin.reach.workspace.sending.waiting':
    '{updates, plural, =0 {Nothing is waiting yet.} one {Waiting: # update to {people, number} people, due {at}.} other {Waiting: # updates to {people, number} people, the first due {at}.}}',
  'admin.reach.workspace.sending.held': 'Held by the gate: {list}.',
  'admin.reach.workspace.sending.held.cost': '{count, number} until money is added',
  'admin.reach.workspace.sending.held.consent': '{count, number} who never agreed',
  'admin.reach.workspace.sending.held.fatigue': '{count, number} at their weekly limit',
  'admin.reach.workspace.sending.held.spam': '{count, number} for spam signals',
  'admin.reach.workspace.sending.byDay': 'By day',
  'admin.reach.workspace.sending.day': 'Day',
  'admin.reach.workspace.sending.done.paused':
    'Sending paused for {workspace}. {owner} got a push, and their Home says so.',
  'admin.reach.workspace.sending.done.resumed':
    'Sending resumed for {workspace}. The sends that waited go in order.',
} satisfies Record<string, string>;
