/**
 * Your product's data in every email (C-135): the event to copy, what each event carried and what
 * it starts, any variable with its own fallback and the picker, and a flow changed after it was on.
 */
export default {
  'app.events.example': 'An event to copy',
  'app.events.example.body':
    'One event with what your emails can use: each value can fill a variable in a template.',
  'app.events.example.how': 'How to send it',
  // On a phone the code waits behind this, so the page leads with what her product sent.
  'app.events.example.show': 'Show the code',
  // On an event's row, an email it started that waits: "Thanks for upgrading waits: no plan".
  'app.events.waits': '{template} waits: no {name}',
  'app.events.example.curl': 'curl',
  'app.events.example.fetch': 'Your server',
  'app.events.example.copy': 'Copy the example',
  'app.events.example.server':
    'Send it from your server: anyone with the key can send events as your product.',
  'app.events.example.key': 'Send it from your server, with your key in place of {placeholder}.',
  'app.events.prop.yes': 'yes',
  'app.events.prop.no': 'no',
  'app.events.starts': 'What each event starts',
  'app.events.starts.none': 'Nothing yet',
  'app.events.starts.help': 'Only flows that are on. Every event still updates the person.',
  'app.tpl.picker.add': 'Add a variable',
  'app.tpl.picker.title': 'Add a variable',
  'app.tpl.picker.close': 'Close',
  'app.tpl.picker.body':
    'Each fills in from the person and the event that starts the email. The examples are from your product’s last events.',
  'app.tpl.picker.person': 'About the person',
  'app.tpl.picker.product': 'From your product',
  'app.tpl.picker.business': 'Your business',
  'app.tpl.picker.example': '{example} · in “{event}”',
  'app.tpl.picker.notSent':
    'What starts this email doesn’t send these, so an email that uses one would wait.',
  'app.tpl.var.ifEmpty': 'If it’s empty',
  'app.tpl.var.none': 'Nothing, so the email waits',
  'app.tpl.var.line': '{source} · {example}',
  'app.tpl.source.product': 'In “{event}”',
  'app.tpl.previewFrom': 'Filled in from {who}’s “{event}” at {time}.',
  // A real email waits now, so the held line is in the present tense.
  'app.tpl.held.waits': 'That email waits',
  'app.tpl.held.event':
    '“{name}” was empty in {who}’s “{event}” at {time}. Give it a fallback below.',
  'app.tpl.saveNote.waitingFor':
    'Live for {flows} as soon as you save. {who}’s email goes once “{name}” has a fallback or your product sends it. You can go back.',
  'app.flows.onAgain.title': 'Turn it on again to use your changes',
  'app.flows.onAgain.body':
    'It was on until you changed it. Turning it on again lets it send with your changes.',
  'app.flows.onAgain.action': 'Turn it on again',
  // The Send step's one choice: her templates, then the emails Reach wrote under their own head.
  'app.flows.step.yours': 'Your templates',
  'app.flows.step.reach': 'Written by Reach',
  'prototype.jData': 'Maya puts her product’s data in an email',
  'prototype.jData.sources':
    'Sources: each event with what it carried, an event to copy, and what each starts.',
  'prototype.jData.write':
    'She writes her own receipt with the order’s facts. Add a variable offers what her product sent.',
  'prototype.jData.fallback':
    'First name falls back to “there”. The others have none, so a send without them waits.',
  'prototype.jData.save': 'Saved as its first version.',
  'prototype.jData.flow': 'Her receipt flow, off: its Send step picks her template.',
  'prototype.jData.again': 'Changed after it was on, it asks to be turned on again.',
  'prototype.jData.on': 'On again, with her template.',
  'prototype.jData.starts': 'Sources says order paid starts her receipt flow.',
};
