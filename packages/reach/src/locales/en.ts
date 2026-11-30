export default {
  // A workspace with no business name yet, in the console's list (C-128).
  'reach.workspaces.unnamed': '{owner}’s workspace',
  // Reach's lines on Operations › Status (C-131): its group, Email in, and what the inbound hook
  // heard in the last {minutes} minutes.
  'reach.name': 'Reach',
  'reach.status.emailIn': 'Email in',
  'reach.status.emailIn.quiet': 'None received in {minutes, number} minutes',
  'reach.status.emailIn.heard': '{total, number} received in {minutes, number} minutes',
  'reach.status.emailIn.refused':
    '{refused, number} of {total, number} refused in {minutes, number} minutes',
  // What really runs where no service is on, for the console's providers panel (C-131).
  'reach.providers.simulator': 'Mail simulator',
  'reach.providers.recorded': 'Recorded answers',
  'reach.providers.post': 'Mail webhook',
  'reach.site.defaultTone': 'Friendly and plain',
  'reach.site.defaultQuestion1': 'How much does it cost?',
  'reach.site.defaultQuestion2': 'How do I get started?',
  'reach.site.defaultQuestion3': 'How do I get in touch with you?',
  // What the site read gives the brain (C-030): the tone's name, and a question with no answer yet.
  'reach.knows.toneTitle': 'Tone',
  'reach.knows.noAnswer': 'People ask this. Add the answer so Reach can reply.',
  // A refund can't be undone, so a new one says why (CONSOLE-03).
  'reach.refund.noReason': 'Say why first: a refund can’t be undone.',
  // The welcome Reach writes itself when the AI has no draft.
  'reach.firstEmail.subject': 'Welcome to {business}',
  'reach.firstEmail.body':
    'Hi, welcome to {business}. {line} Reply to this email with any question and we will get back to you.',
};
