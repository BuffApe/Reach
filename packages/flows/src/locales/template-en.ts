/** Templates (C-069): what a run says of a template, the link at an email's foot, and a test send. */
export default {
  'flows.errors.notYourLine': 'That line is not one of yours, so a template cannot send from it.',
  'flows.errors.unknownVariable':
    'There is no variable called “{name}”. Use one of the variables the template offers.',
  'flows.run.reason.variableEmpty':
    'Held, not sent: “{name}” has no value for this person, and there is no word to use in its place.',
  'flows.run.reason.noTemplate':
    'Skipped: the template this step sends, or the version it asked for, is not there.',
  'flows.send.business': 'this sender',
  'flows.send.footer.unsubscribe': 'Unsubscribe or choose what you get: {link}',
  'flows.send.footer.preferences': 'Choose which emails you get from us: {link}',
  'flows.template.test.subject': 'Test: {subject}',
  'flows.template.test.noChannels':
    'A test needs somewhere to send from, and sending is not set up here.',
  'flows.template.test.text':
    'A test text would go to your own phone, and there is no number for you here yet. Only emails can be tested.',
  'flows.template.test.noLine': 'You have no line to send this on yet, so the test could not go.',
};
