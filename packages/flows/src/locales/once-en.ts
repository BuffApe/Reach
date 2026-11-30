export default {
  'flows.playbook.launch.name': 'Launch announcement',
  'flows.playbook.launch.line': 'Tell your beta users what you’re launching.',
  'flows.playbook.launch.reach.who': 'Your beta users who agreed to Product updates.',
  'flows.playbook.launch.reach.short': 'Your beta users',
  'flows.playbook.launch.words':
    'A starting draft for your business. You can change it before it goes.',
  'flows.playbook.investor.name': 'Investor update',
  'flows.playbook.investor.line': 'Share this month’s numbers with your investors.',
  'flows.playbook.investor.reach.who': 'The people you marked Investor who can get email from you.',
  'flows.playbook.investor.reach.short': 'Your investors',
  'flows.playbook.investor.words':
    'This month’s numbers come from Stripe. The rest starts from your last update.',
  'flows.once.launch.intent': 'Tell my beta users what we’re launching at {business}.',
  'flows.once.launch.subject': 'A launch update from {business}',
  'flows.once.launch.body':
    'Hi,\n\nWe have something new to share at {business}.\n\nYou’ve been with us from the start, and I’d love to hear what you think. Reply to this email and tell me what you’d use it for.',
  'flows.once.beta-feedback.intent': 'Ask my beta users one question.',
  'flows.once.beta-feedback.subject': 'One question about {business}',
  'flows.once.beta-feedback.body':
    'Hi,\n\nYou’ve been part of the {business} beta. What’s the one thing you wish it did? One line back is plenty.\n\nI read every reply myself.',
  'flows.once.investor.subject': '{business}: {month} update',
  'flows.once.investor.lead':
    'In {month}, we had {paying} paying customers and {revenue} in revenue.',
  'flows.once.investor.body': 'Thank you for backing us. I’d love to hear from you.',
  'flows.once.investor.firstName': 'there',
  'flows.once.errors.waiting': 'Another update is waiting. Open it before you start another.',
  'flows.once.errors.changed':
    'The figures, recipients or sender changed. Read the update again before sending.',
  'flows.once.errors.nobody': 'Nobody is marked Investor who can receive this email.',
  'flows.once.errors.paused': 'Sending is paused.',
  'flows.once.errors.line': 'Your own email address needs to be ready before you send.',
  'flows.once.errors.stripe': 'Reach couldn’t read this month’s figures from Stripe.',
  'flows.once.errors.quiet':
    'It’s quiet hours for someone on the list. Send it when they can get email.',
  'flows.once.errors.short': 'Your balance is too low for this update.',
  'flows.once.errors.spam':
    'The spam check found something in the email. Review the words and links before sending.',
} satisfies Record<string, string>;
