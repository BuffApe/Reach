export default {
  'flows.playbook.welcome.name': 'Welcome series',
  'flows.playbook.welcome.line':
    'Three emails in someone’s first week; the last asks how it is going.',
  'flows.playbook.welcome.reach.who':
    'Anyone who signs up in your product from now on and agreed to Product updates. Nobody already on your list, and nobody who asked you to stop.',
  'flows.playbook.welcome.reach.short': 'Who signs up from now on',
  'flows.playbook.welcome.words':
    'From your website and what Reach knows about your business, in your voice. In your email layout, with your signature.',
  'flows.playbook.welcome.from': 'From {address}',
  'flows.playbook.welcome.oldName': 'Welcome new people',
  'flows.playbook.welcome.fallbackName': 'there',
  'flows.playbook.welcome.unnamed': 'Unnamed person',
  'flows.playbook.welcome.knowledgeQuestion':
    'What can a new customer try first, and what useful product tip can help them in their first week?',
  'flows.playbook.welcome.step.sendTitle': 'Send “{subject}”',
  'flows.playbook.welcome.step.greeting': "Hi '{first name}',\n\n{body}",
  'flows.playbook.welcome.step.when': 'Someone signs up in {business}',
  'flows.playbook.welcome.step.when.detail':
    'From your product, from now on: nobody already on your list gets these',
  'flows.playbook.welcome.step.mail-1': 'Send “Welcome to {business}”',
  'flows.playbook.welcome.step.mail-1.detail': 'Right away',
  'flows.playbook.welcome.step.mail-1.body':
    "Hi '{first name}', welcome to {business}. Try one thing you signed up to do today.\n\nIf you get stuck, reply and tell me where.",
  'flows.playbook.welcome.step.wait-1': 'Then, 2 days later',
  'flows.playbook.welcome.step.opened': 'Only those who open them',
  'flows.playbook.welcome.step.opened.detail':
    'Who hasn’t opened the last one is counted, and gets no more',
  'flows.playbook.welcome.step.mail-2': 'Send “A tip for getting started”',
  'flows.playbook.welcome.step.mail-2.detail': 'On day two',
  'flows.playbook.welcome.step.mail-2.body':
    "Hi '{first name}',\n\nTry using {business} for one small task you do often. If you’d like help getting started, reply and tell me what you’re trying to do.",
  'flows.playbook.welcome.step.wait-2': 'Then, 5 days later',
  'flows.playbook.welcome.step.mail-3': 'Send “Your first week with {business}”',
  'flows.playbook.welcome.step.mail-3.detail': 'On day seven',
  'flows.playbook.welcome.step.mail-3.body':
    "Hi '{first name}', you’ve had {business} a week. How is it going?\n\nIf something got in the way, reply and tell me.",
  'flows.playbook.welcome.step.tell': 'Tell me if they reply',
  'flows.playbook.welcome.step.tell.detail': 'A note on Home',
  'flows.errors.welcomeNeedsEvents': 'Your product doesn’t send sign-ups yet.',
} satisfies Record<string, string>;
