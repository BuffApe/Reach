export default {
  'conversations.errors.watcher':
    'A watcher can read and add private notes, but cannot answer or hold a conversation.',
  'conversations.errors.held':
    'Someone else has this conversation. Only the owner can take it back.',
  'conversations.errors.own':
    'This came to someone’s own address, so it stays theirs. Ask them in a note.',
  'conversations.errors.notYours':
    'Only the person who has this conversation, or the owner, can change it.',
  'conversations.errors.cannotHold':
    'That person cannot hold a conversation. Choose an owner or a teammate.',
  'conversations.errors.snoozePast': 'Snooze until a time that has not come yet.',
  'conversations.errors.nothingToChange': 'Say what to change: when it is done, or when it wakes.',
  'conversations.errors.remindPast': 'Remind me at a time that has not come yet.',
  'conversations.errors.mention':
    'A note can only mention an owner or a teammate of this workspace. Choose someone on the team.',
  'conversations.errors.again':
    'Another message was being added to this conversation at the same moment. Try again.',
  'conversations.errors.noPerson':
    'This conversation is not with someone in your people yet, so a reply cannot be checked. Add them first.',
  'conversations.errors.noGate': 'Replies need the sending checks, which are not turned on.',
  'conversations.errors.noDraft': 'The AI did not write a draft for this one. Write it yourself.',
  'conversations.errors.dialOff': 'The dial for this is Off, so the AI does not offer it.',
  'conversations.errors.noBrain':
    'Reach has nothing to keep an answer in yet. Teach it your business first.',
  'conversations.ai.from.known': 'From {title}',
  'conversations.ai.from.thread': 'From their email',
  'conversations.errors.noChannel': 'The email line is not there to send from, so nothing went.',
  'conversations.errors.address':
    'One of the addresses is not an email address. Check it and try again.',
  'conversations.errors.noRecipient': 'Say who it goes to: add someone to To.',
  'conversations.errors.noWords': 'Write something before you send it.',
  'conversations.errors.filesTooBig':
    'The files are too big to send together. One email carries 25 MB at most.',
  'conversations.write.origin': 'Written to from the inbox',
  'conversations.write.forwarded': '---------- Forwarded message ----------',
  'conversations.actions.write': 'Send an email you wrote',
  'conversations.actions.save_draft': 'Keep a draft',
  'conversations.actions.delete_draft': 'Throw away a draft',
  'conversations.actions.reply': 'Answer a conversation',
  'conversations.actions.open': 'Add to a conversation',
  'conversations.actions.link_reply': 'Remember what a reply answered',
  'conversations.actions.take': 'Take a conversation',
  'conversations.actions.assign': 'Hand over a conversation',
  'conversations.actions.update_thread': 'Finish or snooze a conversation',
  'conversations.actions.note': 'Add a private note',
  'conversations.actions.alert': 'Buzz the team’s phones',
  'conversations.actions.set_alert_settings': 'Change what buzzes your phone',
  'conversations.actions.set_sent_view': 'Choose how your Sent opens',
  'conversations.actions.not_spam': 'Move a conversation out of Spam',
  'conversations.actions.cancel_reminder': 'Cancel a reminder',
  'conversations.actions.show_images': 'Always show the pictures from a sender',
  // A push crosses Apple's and Google's servers and shows on a lock screen: it says that something
  // needs you, and nothing of what was said (C-024).
  'conversations.alerts.mine.title': 'New mail for you',
  'conversations.alerts.mine.body': 'Something came to your own address. Open Reach to read it.',
  'conversations.alerts.mention.title': 'You were mentioned',
  'conversations.alerts.mention.body': 'A teammate mentioned you in a note. Open Reach to see it.',
  'conversations.alerts.reminder.title': 'A reminder came due',
  'conversations.alerts.reminder.body': 'Open Reach to see what it was.',
  'conversations.alerts.handed.title': 'A conversation is yours now',
  'conversations.alerts.handed.body': 'Someone handed it to you. Open Reach to pick it up.',
  'conversations.alerts.paused.title': 'Sending is paused',
  'conversations.alerts.paused.body': 'Open Reach to see why and what to do.',
  // Reach's team paused the workspace's sending (C-130): the same `paused` alert, in their words. No "see why":
  // the words they paused it for are for Reach's staff only, and the push never accuses anyone.
  'conversations.alerts.pausedByReach.title': 'Reach’s team paused your sending',
  'conversations.alerts.pausedByReach.body': 'Open Reach to write to us.',
  'conversations.alerts.milestone.title': 'A milestone',
  'conversations.alerts.milestone.body':
    'Something you were waiting for happened. Open Reach to see it.',
};
