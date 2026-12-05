/** One email her product sends (C-137): why the route refuses one at once. */
export default {
  'flows.send.errors.key':
    'That key isn’t one that works. Use the key your product sends events with, or make a new one in Reach.',
  'flows.send.errors.template':
    'There is no template by that name or ID. Use the name it has in Reach, or its ID.',
  'flows.send.errors.marketing':
    'This template is for marketing. Send it from an update or a flow, where consent is checked.',
  'flows.send.errors.notEmail':
    'This template is for texts. Your product can send email templates.',
  'flows.send.errors.empty':
    '“{name}” has no value and no word to use in its place. Send it in data, or give it a fallback in Reach.',
  'flows.send.errors.tooMany':
    'This key sent 300 emails in the last minute. Wait a minute, then send the rest.',
  /** A send that couldn't go within a day of being asked for (C-142); `why` is what held it, or nothing. */
  'flows.send.dayPassed': 'Not sent: it waited a day without going, so Reach stopped trying. {why}',
};
