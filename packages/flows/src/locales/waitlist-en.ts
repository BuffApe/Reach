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
