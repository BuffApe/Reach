/** The gate's reasons, written plainly: what a screen says when it holds or skips someone. */
export default {
  'flows.gate.reason.consentAgreed':
    'They agreed to {channel, select, email {email} other {texts}}.',
  'flows.gate.reason.consentTopicAgreed':
    'They agreed to {topic} by {channel, select, email {email} other {text}}.',
  'flows.gate.reason.consentTransactional':
    'This is a receipt, sign-in code or password reset, so it does not need their marketing yes.',
  'flows.gate.reason.consentNotAgreed':
    'They said no to {channel, select, email {email} other {texts}}.',
  'flows.gate.reason.consentUnknown':
    'They have not said yes to {channel, select, email {email} other {texts}}, and no answer is never a yes.',
  'flows.gate.reason.consentTopicNotAgreed':
    'They said no to {topic} by {channel, select, email {email} other {text}}.',
  'flows.gate.reason.consentTopicUnknown':
    'They have not said yes to {topic} by {channel, select, email {email} other {text}}, or it is not one of your topics.',
  'flows.gate.reason.consentStopped':
    'They asked us to stop, so nothing goes to them on any channel.',
  'flows.gate.reason.consentTransactionalAfterStop':
    'They asked us to stop, which ends marketing. A receipt, sign-in code or password reset still goes to them.',
  'flows.gate.reason.consentStoppedText':
    'They replied STOP, which stops every text, receipts and sign-in codes included.',
  'flows.gate.reason.consentNobody': 'Nobody in your list has that ID.',
  'flows.gate.reason.consentUnchecked':
    'Their consent could not be checked, so this waits instead of going unchecked.',
  'flows.gate.reason.contentUnsubscribe': 'It carries its unsubscribe link.',
  'flows.gate.reason.contentStop': 'It carries the STOP line.',
  'flows.gate.reason.contentTransactional':
    'A receipt, sign-in code or password reset needs no unsubscribe link or STOP line.',
  'flows.gate.reason.contentDisguised':
    'It is marked as a receipt, sign-in code or password reset but is about {contentType}, so it is checked as marketing.',
  'flows.gate.reason.contentNoUnsubscribe':
    'The email has no unsubscribe link in its words yet. Add one and it can go.',
  'flows.gate.reason.contentNoStop':
    'The text has no STOP line yet, such as "Reply STOP to opt out". Add one and it can go.',
  'flows.gate.reason.quietClear': 'It is not between 9 PM and 8 AM where they are.',
  'flows.gate.reason.quietOver':
    'It is between 9 PM and 8 AM where they are, so it waits for 8 AM. Their time zone came from {from, select, file {their file or event} business {your business} other {their phone area code}}.',
  'flows.gate.reason.quietTransactional':
    'Quiet hours do not hold a receipt, sign-in code or password reset.',
  'flows.gate.reason.costWithin':
    'It takes at most {cost} from your balance of {balance}. Nothing is taken until it goes.',
  'flows.gate.reason.costHeld':
    'It takes at most {cost}, held from your balance of {balance} while it waits. It is taken when it goes and given back if it does not.',
  'flows.gate.reason.costFree': 'It costs nothing: the first sends to your own address are free.',
  'flows.gate.reason.costNotMetered': 'Your balance is not turned on, so nothing is taken for it.',
  'flows.gate.reason.costShort':
    'It would take at most {cost} and your balance is {balance}, {needed} short. It waits whole and goes after you add money and confirm.',
  'flows.gate.reason.costZero':
    'Your balance is {balance}, so this waits, receipts and sign-in codes too. It goes after you add money and confirm.',
  'flows.gate.reason.costNoPrice':
    'There is no price for {channel, select, email {email} other {texts}} yet, so this waits instead of going unpriced.',
  'flows.gate.reason.costUnchecked':
    'Your balance could not be checked, so this waits instead of going unpaid.',
  'flows.gate.reason.costTaken': 'It was added to your running total.',
  'flows.gate.reason.costSent': 'It went out, and nothing was added to your running total.',
  'flows.gate.reason.fatigueClear':
    'They got {count, plural, one {# email} other {# emails}} from you in the last 7 days, under your limit of {limit} a week.',
  'flows.gate.reason.fatigueAtLimit':
    'They already got {count, plural, one {# email} other {# emails}} from you in the last 7 days, and your limit is {limit} a week, so they are skipped this time. They get the next one.',
  'flows.gate.reason.dailyAtLimit':
    'Your business is new, so for now it sends up to {limit} emails a day, and {count, plural, one {# email has} other {# emails have}} gone out in the last 24 hours. This one waits and goes out as soon as there is room.',
  'flows.gate.reason.spamClear': 'Nothing in the subject or the words looks like spam.',
  'flows.gate.reason.spamFound':
    'Many inboxes would treat this as spam, so it waits for you to fix it.{subject, select, yes { The subject shouts, with capital letters or !!. Write it the way you would say it.} other {}}{words, select, yes { The words include a phrase like "free money" or "act now". Say what you mean in your own words.} other {}}{links, select, yes { A link goes through a shortener such as bit.ly, which hides where it leads. Use the full link.} other {}}',
  'flows.gate.reason.postalSaved': 'Your postal address goes at the bottom of the email.',
  'flows.gate.reason.postalMissing':
    'The law asks for a postal address in every marketing email, and you have not added yours yet. Add it once and this can go.',
} as const;
