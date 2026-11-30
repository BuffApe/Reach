export default {
  'contacts.errors.watcher': 'A watcher can read people, but cannot change them.',
  'contacts.errors.owner': 'Only the owner can find a person to forget, or forget them.',
  'contacts.errors.forgotten':
    'That address belongs to someone who was forgotten, so it is not added.',
  'contacts.errors.notWaiting':
    'Nobody is waiting to be forgotten there, so there is nothing to keep.',
  'contacts.errors.noAddress': 'Give an email address or a phone number.',
  'contacts.errors.badPhone':
    'That phone number does not look right. Use ten digits, or start with + and the country.',
  'contacts.errors.badEmail': 'That email address does not look right.',
  'contacts.errors.findWhat': 'Say who to find: an id, an email address or a phone number.',
  'contacts.errors.samePerson': 'Choose two different people to merge.',
  'contacts.errors.alreadyUndone': 'That merge was already undone.',
  'contacts.errors.undoLate': 'That merge can no longer be undone.',
  'contacts.errors.undoBlocked':
    'This person was merged into someone else since. Undo that merge first.',
  'contacts.errors.stopped':
    'This person asked us to stop. Only they can start it again, so nothing else changes it.',
  'contacts.errors.stopTopic':
    'A stop is from everything, so it is never about one topic. Say it without a topic.',
  'contacts.errors.noTopic': 'That is not one of your topics.',
  'contacts.errors.topicTaken': 'You already have a topic with that name.',
  'contacts.errors.topicName': 'A topic you added needs a name.',
  'contacts.errors.topicStarter': 'The three topics you started with can be renamed, not removed.',
  'contacts.errors.again': 'That person was being changed at the same moment. Try again.',
  'contacts.errors.importEmpty':
    'That file has no rows. Add the people under a first line that names the columns.',
  'contacts.errors.importBig':
    'That file is too long to bring in at once. Split it and bring in each part.',
  'contacts.errors.importColumn': 'That column is not in the file.',
  'contacts.errors.importStarted': 'This import has started, so its columns cannot change.',
  'contacts.errors.importNoEmail': 'Say which column has the email addresses first.',
  'contacts.errors.importNobody':
    'No row has an email address we can use, so there is nobody to bring in.',
  'contacts.errors.stripeOff':
    'Stripe cannot be connected to Reach here yet, so there are no customers to read.',
  'contacts.errors.stripeNotConnected':
    'Connect your Stripe account first, and then we read your customers.',
  'contacts.errors.stripeFailed': "Stripe didn't answer. Nothing was read. Try again in a moment.",
  'contacts.errors.stripeBig':
    'You have more customers in Stripe than we can bring in at once (10,000).',
  'contacts.errors.keyRefused':
    'That key does not work. It may be wrong, or stopped. Make a new one in Reach.',
  'contacts.errors.keyExists': 'Your product already has a key. Stop it first to make another.',
  'contacts.errors.noKey': 'Make a key first, then send a test event.',
  'contacts.actions.create_event_source': 'Make the key your product sends events with',
  'contacts.actions.revoke_event_source': "Stop your product's key",
  'contacts.actions.send_test_event': 'Send a test event',
  'contacts.actions.create_import': 'Read a file of people',
  'contacts.actions.connect_stripe': 'Read your Stripe customers',
  'contacts.actions.begin_stripe': 'Start connecting your Stripe account',
  'contacts.actions.return_stripe': 'Finish connecting your Stripe account',
  'contacts.actions.stop_stripe': 'Disconnect your Stripe account',
  'contacts.actions.match_column': 'Say what a column means',
  'contacts.actions.start_import': 'Bring in the people of a file',
  'contacts.actions.upsert': 'Add a person',
  'contacts.actions.add_tag': 'Tag a person',
  'contacts.actions.remove_tag': 'Take a tag off a person',
  'contacts.actions.merge': 'Merge two people',
  'contacts.actions.undo_merge': 'Undo a merge',
  'contacts.actions.record_consent': 'Write down what a person agreed to',
  'contacts.actions.add_topic': 'Add a topic',
  'contacts.actions.change_topic': "Change a topic's name or what people read",
  'contacts.actions.remove_topic': 'Remove a topic',
  'contacts.actions.restore_topic': 'Bring a topic back',
  'contacts.actions.preference_link': 'Make the link for a person in an email',
  'contacts.actions.mark_not_spam': 'Say mail from an address is not spam',
  'contacts.not_spam.origin': 'Marked as not spam',
};
