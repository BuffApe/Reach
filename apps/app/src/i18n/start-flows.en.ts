/**
 * Waitlist and payments start flows (C-136): the join page's first name and its greeting, Welcome
 * them when they join on the waitlist's playbook (its sheet turns it on), "Payments start your
 * flows" on the Stripe page,
 * the start picker in a flow's first step (each start in plain words with where it comes from),
 * and what a start brings to the variable picker. The prototype's two journeys are here too.
 */
export default {
  'app.wlpage.firstName': 'First name (optional)',
  'app.wlpage.confirmed.named': 'You’re on the list, {name}',
  'app.wlpage.consentWelcome':
    'By joining, you agree that {business} emails you about this list: once to confirm, a welcome with your place, and when you’re let in. Nothing else, and every email has a link to leave.',

  'app.waitlist.welcome.title': 'When someone joins',
  'app.waitlist.welcome.none':
    'Greet each person by their first name, with their place in line, as soon as they confirm.',
  'app.waitlist.welcome.off':
    'Your welcome is off, so nobody who joins gets it until you turn it on.',
  'app.waitlist.welcome.on':
    '{n, plural, =0 {On. Nobody has joined since, so nobody has had it yet.} one {On. # person welcomed, with their place in line.} other {On. # people welcomed, each with their place in line.}}',
  'app.waitlist.welcome.onNamed': 'On. {name} welcomed at #{place}.',
  'app.waitlist.welcome.action': 'Welcome them when they join',
  'app.waitlist.welcome.open': 'Open the welcome',
  'app.waitlist.welcome.who': 'Goes to each person who confirms a place, from now on',
  'app.waitlist.welcome.detail': 'Once each, as soon as they confirm · about {rate} an email',
  'app.waitlist.welcome.turnOn': 'Turn it on',

  'app.stripe.readsPayments': 'New payments, and trials and subscriptions that end',
  'app.stripe.readsPaymentsWhen':
    'Every {n, plural, one {minute} other {# minutes}}, so they can start your flows.',
  'app.stripe.pay.title': 'Payments start your flows',
  'app.stripe.pay.last': 'Last payment',
  'app.stripe.pay.none': 'None read yet',
  'app.stripe.pay.lastText': '{plan} · {amount} from {who}',
  'app.stripe.pay.listen.order_paid': 'A payment',
  'app.stripe.pay.listen.trial_ended': 'A trial ends',
  'app.stripe.pay.listen.subscription_ended': 'A subscription ends',
  'app.stripe.pay.starts': 'Starts {flows}',
  'app.stripe.pay.startsNone': 'Starts nothing yet',
  'app.stripe.pay.unreadable.title': 'Reach can’t read payments from this connection',
  'app.stripe.pay.unreadable.body':
    'No payment starts a flow until you connect Stripe again. Your people stay.',
  'app.stripe.pay.reconnect': 'Reconnect Stripe',
  'app.stripe.pay.cantRead': 'Can’t read payments',
  'app.stripe.pay.cadence':
    'Reach checks Stripe for new payments by itself, every {n, plural, one {minute} other {# minutes}}: it only reads, and checking costs nothing. Read again only checks now, for new customers, and shows who’s new before anyone is added.',

  'app.starts.group.reach': 'Your list and waitlist',
  'app.starts.group.stripe': 'From Stripe',
  'app.starts.group.product': 'From your product',
  'app.starts.list': 'When someone joins your list',
  'app.starts.waitlist_joined': 'When someone joins your waitlist',
  'app.starts.order_paid': 'When Stripe says they paid',
  'app.starts.trial_ended': 'When a trial ends',
  'app.starts.subscription_ended': 'When a subscription ends',
  'app.starts.product': 'When your product sends {event}',
  'app.starts.step.list': 'Someone joins your list',
  'app.starts.step.waitlist_joined': 'Someone joins your waitlist',
  'app.starts.step.order_paid': 'Stripe says they paid',
  'app.starts.step.trial_ended': 'A trial ends in Stripe',
  'app.starts.step.subscription_ended': 'A subscription ends in Stripe',
  'app.starts.step.product': 'Your product sends {event}',
  'app.starts.from.people': 'From People',
  'app.starts.from.waitlist': 'From your waitlist, once they confirm',
  'app.starts.from.stripe':
    'From Stripe, checked every {n, plural, one {minute} other {# minutes}}',
  'app.starts.from.product': 'Your product tells us',
  'app.starts.sub.people': 'Anyone added in People, from now on',
  'app.starts.sub.waitlist': 'Once they confirm their place',
  'app.starts.sub.stripe': 'From Stripe, every {n, plural, one {minute} other {# minutes}}',
  'app.starts.sub.stripeOff': 'Stripe isn’t connected',
  'app.starts.sub.unreadable': 'Reach can’t read Stripe’s payments now',
  'app.starts.sub.product': 'From your product, as it happens',
  'app.starts.brings': 'Brings {names} to this flow’s emails.',
  'app.starts.off.title': 'Stripe isn’t connected',
  'app.starts.off.body': 'Connect it, and Stripe can start this flow.',
  'app.starts.source.waitlist': 'From your waitlist, once they confirm their place',

  'app.origin.waitlist': 'Joined your waitlist for {detail}',
  'app.starts.consent.label': 'Waitlist emails only',
  'app.starts.consent.waitlist': 'From its page, {date}',

  'app.tpl.source.stripe': 'From Stripe, when they pay',
  'app.tpl.source.waitlist': 'From your waitlist, when they join',
  'app.tpl.picker.fromStart': '{example} · from {who}',
  'app.tpl.picker.referred': '{example} · empty when nobody referred them',
  'app.tpl.previewFrom.waitlist': 'Filled in from {who} joining your waitlist at {time}.',
  'app.tpl.previewFrom.stripe': 'Filled in from {who}’s payment in Stripe at {time}.',

  'prototype.jStartWaitlist': 'Priya joins the waitlist, and Maya’s welcome greets her by name',
  'prototype.jStartWaitlist.playbook':
    'On the waitlist’s page, one part says what a welcome would do: Welcome them when they join.',
  'prototype.jStartWaitlist.sheet':
    'It shows the welcome as it arrives and who gets it. She turns it on there.',
  'prototype.jStartWaitlist.on': 'Back on the page, the welcome is on. Nobody has joined since.',
  'prototype.jStartWaitlist.page':
    'Priya opens the page and gives her first name beside her email.',
  'prototype.jStartWaitlist.sent': 'She checks her email and confirms her place.',
  'prototype.jStartWaitlist.place': 'Her place greets her by name.',
  'prototype.jStartWaitlist.back':
    'Back on the waitlist’s page, the welcome names Priya and her place.',
  'prototype.jStartPaid': 'Tomas pays on Stripe, and Maya’s thank-you goes out',
  'prototype.jStartPaid.stripe':
    'Reach read Tomas’s payment for Pro 3 minutes ago. It checks every 5 minutes.',
  'prototype.jStartPaid.flow':
    'Her thank-you starts when Stripe says they paid, and thanks them by name for their plan.',
  'prototype.jStartPaid.start': 'Turned off to change it, its first step picks what starts it.',
  'prototype.jStartPaid.template': 'Its email adds the plan from what Stripe sent.',
} satisfies Record<string, string>;
