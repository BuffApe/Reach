export default {
  'channels.errors.noAdapter': 'That kind of line cannot be used yet.',
  'channels.errors.address': 'That is not a valid address for this kind of line.',
  'channels.errors.capability': 'A line of this kind cannot be set up that way.',
  'channels.errors.addressTaken': 'That address is already a line.',
  'channels.errors.paused': 'This line is paused, so nothing can be sent on it.',
  'channels.errors.receiveOnly': 'This line only receives, so nothing can be sent on it.',
  'channels.errors.domain': 'That is not a domain name. Use something like yourproduct.com.',
  'channels.errors.domainTaken': 'That domain is already connected to another workspace.',
  'channels.errors.domainNotReady':
    'This domain is not ready yet, so no address can be added on it. Add its records and check them first.',
  'channels.errors.ownAddressOnly':
    'This address is not ready to send to others yet. Until its domain is ready, it sends only to its owner.',
  'channels.errors.domainHeld':
    'This address can’t send for now. Fix its domain record and check it again.',
  'channels.errors.noReachAddress':
    'There is no Reach address to forward to yet. Send your first email from Reach first.',
  'channels.errors.forwardNotBack':
    'The test email has not come back yet. Check the steps, send it again, then keep the line.',
  'channels.errors.forwardKept':
    'This line is already kept for another mailbox. Its mailbox stays as it was tested.',
  'channels.forward.testSubject': 'Reach test email [{token}]',
  'channels.forward.testBody':
    'This is a test from Reach. If you can read it in Reach too, forwarding to {address} works. You do not need to answer it.',
  'channels.errors.notOwn': 'Only someone’s own address can be sent from on their behalf.',
  'channels.errors.sendAsSelf': 'You already send from your own address.',
  'channels.errors.notMember': 'That person is not on the team.',
  'channels.errors.untilPast': 'That time has already passed. Pick a later one.',
  'channels.errors.signOwn': 'Someone’s own address always goes out with their name.',
  'channels.errors.sendAsNotAllowed':
    'You may not send as the owner of this address now. Ask them to let you again.',
  'channels.actions.grant_send_as': 'Let someone send as you',
  'channels.actions.take_back_send_as': 'Take back a yes to send as you',
  'channels.actions.give_address': 'Give someone an address of their own',
  'channels.inbound.stoppedSubject': 'You are unsubscribed',
  'channels.inbound.stoppedBody':
    'We got your message and have stopped. You will not get any more email from us. If this was a mistake, just write back and tell us.',
  'channels.inbound.origin': 'Wrote to us by email',
  'channels.actions.add_line': 'Add a line',
  'channels.actions.send': 'Send a message',
  'channels.actions.add_domain': 'Add a domain',
  'channels.actions.check_domain': 'Check a domain',
  'channels.actions.add_address': 'Add an address',
  'channels.actions.update_line': 'Change a line',
  'channels.actions.receive_here': 'Receive mail on a domain',
  'channels.actions.set_catch_all': 'Catch mail for addresses nobody made',
  'channels.errors.subdomain':
    'Use one plain name for the subdomain, such as help: letters, numbers and hyphens, no dots.',
  'channels.errors.subdomainUsed':
    'Your sending records already use that name. Pick another one, such as help.',
  'channels.errors.noReceive':
    'This email service does not receive mail for your domain, so your mail stays where it is.',
  'channels.errors.receiveOn':
    'Mail already comes in here. To change the way, put the old record back first.',
  'channels.errors.receiveReplaces':
    'This domain already gets its mail somewhere else, and that stops once the record changes. Say that you want to replace it first.',
  'channels.actions.keep_provider': 'Keep your mail provider for some inboxes',
  'channels.actions.free_split': 'Say the addresses are freed up at your provider',
  'channels.actions.undo_split': 'Undo keeping your mail provider',
  'channels.errors.splitOn':
    'You are keeping your mail provider for some inboxes. Undo that first to receive the whole domain here.',
  'channels.errors.splitReceiving':
    'Mail to this domain already comes in to Reach. Keeping your provider is for a domain whose mail stays there.',
  'channels.errors.splitProvider':
    'Your mail is not at Google Workspace, Microsoft 365 or Zoho Mail, so there is no route to add there.',
  'channels.errors.splitNone': 'Pick at least one address to bring to Reach.',
  'channels.errors.splitSteps': 'Ask for the steps first.',
  'channels.errors.splitSendNotReady':
    'Sending is not ready yet. Check the records first, then send the test mail.',
  'channels.errors.splitTested': 'The test mail already came through.',
  'channels.errors.splitNoLine':
    'There is no address on this domain to send the test mail from yet. Add one first.',
  'channels.errors.splitNotYet':
    'The test mail has not come through yet, so no address can be freed up. Send it and check first.',
  'channels.split.testSubject': 'Reach test mail',
  'channels.split.testBody':
    'This is a test mail from Reach, sent through your provider’s route to {address}. You do not need to do anything with it.',
  'channels.inbound.bounceSubject': 'Your email could not be delivered',
  'channels.inbound.bounceBody':
    'We could not deliver your email to {address}: no one here has that address. Please check it and write again.',
};
