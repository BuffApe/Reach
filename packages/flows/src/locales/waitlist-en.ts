export default {
  'flows.waitlist.defaultProduct': 'Early access to {business}',
  'flows.waitlist.defaultPitch': 'Join the list for early access.',
  'flows.waitlist.name': 'Waitlist with referral ranks',
  'flows.waitlist.line': 'Give each confirmed sign-up a place and invite people from the top.',
  'flows.waitlist.email.link': '[your link]',
  'flows.waitlist.email.leaveLink': '[link to leave]',
  'flows.waitlist.confirmation.subject': 'Confirm your place on the list',
  'flows.waitlist.confirmation.body':
    'Confirm your place on the {business} waitlist:\n{link}\n\nLeave the list: {leave}',
  // C-136: the confirmation greets them by the first name they gave, or by its fallback.
  'flows.waitlist.confirmation.hello': 'Hi {name},',
  'flows.waitlist.confirmation.helloThere': 'Hi there,',
  // C-136: Welcome them when they join, made on as a flow with its own template.
  'flows.waitlist.welcome.name': 'Welcome to the {product} waitlist',
  'flows.waitlist.welcome.template': 'Welcome to the list',
  'flows.waitlist.welcome.subject': "You’re on the list, '{first name}'",
  'flows.waitlist.welcome.body':
    "Hi '{first name}', you’re number '{position}' on the '{waitlist}' list. We’ll write again as soon as it’s your turn.\n\n{business}",
  'flows.waitlist.welcome.fallbackName': 'there',
  'flows.waitlist.invite.subject': 'Your invite to {business}',
  'flows.waitlist.invite.body':
    'Your place is ready. Sign up below within {days, number} days.\n{link}\n\nLeave the list: {leave}',
  'flows.waitlist.errors.closed': 'Open the page before letting people in.',
  'flows.waitlist.errors.paused': 'Sending is paused. Everyone keeps their place.',
  'flows.waitlist.errors.line': 'Set up a sending address before letting people in.',
  'flows.waitlist.errors.lineChanged': 'The line changed. Check who is next and try again.',
  'flows.waitlist.errors.balance':
    'Your balance cannot cover these invites. Everyone keeps their place.',
  'flows.waitlist.errors.sending': 'Invites are still sending. Everyone keeps their place.',
  'flows.waitlist.errors.unavailable':
    'Sign-up is unavailable right now. Try again before your invite expires.',
} satisfies Record<string, string>;
