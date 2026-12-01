import { onInboundMail } from '@buffcore/modules/notifications';
import { defineExtension } from '@buffcore/server';
import { answerInbound } from './answer.ts';

/**
 * The open inbound-mail extension (C-098). BuffCore receives mail, proves it came from the provider and
 * hands it once to `onInboundMail`; this reads it and gives it to `channels`. No table, no host, no
 * screen of its own: what Maya sees is the conversation `channels` and `conversations` make of it.
 */
export default defineExtension({
  key: 'inboundmail', // a literal: `ape check compatible` finds a module by its key in the source
  description:
    "Reads each mail BuffCore received and proved, once: its sender, words, HTML and attachments' names, kinds and sizes, with the provider's spam and virus verdicts and the reply headers BuffCore read. It hands the mail to the channels package by key (channels.take_mail) with the addresses the provider delivered it to, the envelope, since forwarded mail keeps its original To; channels finds the lines and follows the inbox's path from there. A mail the provider marks as a virus is not read and is kept out of the inbox. A mail that cannot be read, or has no sender, is passed over, not retried. It keeps nothing of its own, calls no host, and logs no address, subject or words. Without channels installed, mail is received and nothing is done with it.",
  requires: { buffcore: '0.8.26' },
  reads: ['content', 'contact'],
  hosts: [],
  uses: ['channels.take_mail'],
  contributes: [onInboundMail.add(answerInbound)],
});
