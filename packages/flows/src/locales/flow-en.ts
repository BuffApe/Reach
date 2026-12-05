/** What a run says about each step, and the refusals of the flow engine (C-065) and its triggers (C-066). */
export default {
  'flows.errors.notOn': 'That flow is not turned on, so it cannot be started. Turn it on first.',
  'flows.errors.notTimed': 'That flow does not start at a time. Say when it starts first.',
  'flows.errors.noTimeLeft': 'That time has already passed, and there is no next one.',
  'flows.errors.noDate':
    'That flow counts from a date of each person, and this call did not give a valid one.',
  'flows.run.reason.waitedTime': 'The wait is over.',
  'flows.run.reason.waitedEvent': 'What it waited for happened.',
  'flows.run.reason.waitTimedOut': 'It waited as long as it said it would, and went on.',
  'flows.run.reason.decideGo': 'The rule said to go on.',
  'flows.run.reason.decideEnd': 'The rule said to stop here, so the run ended.',
  'flows.run.reason.missing': 'Skipped: this step needs {needs}, which is not set up here.',
  'flows.run.reason.noPerson': 'Skipped: this step is about a person, and this run has none.',
  'flows.run.reason.noAddress': 'Skipped: there is no address for them on that channel.',
  'flows.run.reason.noLine':
    'Skipped: you have no line to send {channel, select, email {email} other {texts}} on.',
  'flows.run.reason.gateSkipped': 'Not sent. {why}',
  'flows.run.reason.gateHeld': 'Held, not sent. {why}',
  'flows.run.reason.sent': 'Sent.',
  'flows.run.reason.tagged': 'Tagged “{tag}”.',
  'flows.run.reason.updated':
    '{field, select, zone {Time zone set to {value}.} other {Name changed to {value}.}}',
  'flows.run.reason.alerted': 'The team was told: {text}',
  'flows.run.reason.alertNoted': 'Noted for the team: {text}',
  'flows.run.reason.undone': 'Stopped: the update was undone, so nothing was sent to them.',
  'flows.run.reason.gaveUp':
    'Not sent: the email provider stayed down for a day, so Reach stopped trying.',
  'flows.run.reason.suppressed':
    'Not sent: an email to this address bounced or was marked as spam, so Reach stopped emailing it.',
  'flows.run.reason.stopReply': 'Stopped: they replied, and this flow stops when someone replies.',
  'flows.run.reason.stopEvent':
    'Stopped: your product said they did {event}, and this flow stops when they do.',
  'flows.run.reason.noAccess':
    'Skipped: this run started from an event, with no one signed in for it, so it could not look up the person or send.',
  'flows.run.reason.refused':
    'Not sent: {refusal, select, ownAddress {it goes from someone’s own address, and only they can send from it. Choose a shared address for this email.} other {the email was refused, so it couldn’t be sent.}}',
};
