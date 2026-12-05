import { defaultRules } from '@buffcore/modules/rules';
import { defineExtension } from '@buffcore/server';
import { z } from 'zod';
import { messageOpens } from './message-opens.ts';
import './email-service.ts';
import {
  addLine,
  getMessage,
  listDomains,
  listLines,
  listMessages,
  quote,
  send,
  sendingFrom,
} from './contract.ts';
import { checkReadyDomain, recheckReadyDomains } from './domain-jobs.ts';
import {
  DomainEntity,
  DomainRecordEntity,
  LineEntity,
  MessageEntity,
  SendAsEntity,
} from './entity.ts';
import { forgetting } from './forget.ts';
import { takeMail } from './inbound-mail-contract.ts';
import en from './locales/en.ts';
import es from './locales/es.json' with { type: 'json' };
import migrations from './migrations/index.ts';
import { privacy } from './privacy.ts';
import { routes } from './routes.ts';
import { listSendingCounts } from './sending-contract.ts';
import { DIRECTIONS, LINE_KINDS, MESSAGE_STATUSES } from './vocabulary.ts';
import { listWorkspaceActivity } from './workspaces-contract.ts';

/** The key an offer is asked for by: `<this extension>.<route name>`. */
const offer = (route: { name: string }) => `channels.${route.name}`;

/**
 * Lines a business talks through, and the messages sent and received on them, behind one adapter
 * contract, and the domains its email addresses are on. It knows nothing of any product: the email
 * adapter sends through BuffCore's email service and the DNS is a fake, a provider's resolver is
 * added behind the same contract (declaring its host and its places) by a later change.
 */
export default defineExtension({
  key: 'channels',
  description:
    "Lines (an email address, later a phone number, push or in-app) with an owner, a purpose and hours (its owner can change both), and the messages sent and received on them. Every channel is an adapter behind one contract: send, receive, capabilities, the consent it needs and its cost. Email also has the domains its addresses are on: the records to add, as the email service in use gives them (C-097: Amazon SES's DKIM, bounce address and SPF, with Reach's DMARC; a mail server by SMTP gives none, so Reach asks only for SPF and DMARC), a check (pending, ready or one record wrong; SES also says when it is verified) and addresses on a ready domain; until a domain is ready an address sends only to its owner. Email goes out through the email service that is on (Resend, Amazon SES or SMTP; with none, development writes it to a file) from the address that service is set up with, with replies to the line, the thread headers of the conversation, and once per job however often it runs; a send by SMTP stays sent. Open reports are recorded separately from delivery status and exposed to sending flows as per-message open facts. Every send names the workspace it is for (C-096): Amazon SES makes the workspace its own sending tenant before its first send and tags each mail with it, so one business's bounces and complaints pause only that business; Resend and SMTP ignore it. The host supplies DNS (the simulator in development). The worker checks ready domains daily. A previously ready domain that no longer passes holds all sending on its addresses until its Check passes again. Receiving is checked separately and can continue. Who may do what (C-125): each action is the route key, held through a role in the workspace. A Teammate holds channels.add_line, channels.update_line, channels.send, channels.add_domain, channels.check_domain, channels.add_address, channels.grant_send_as, channels.take_back_send_as, channels.test_forwarding, channels.keep_forwarding and channels.test_split; only the Owner holds channels.give_address, channels.receive_here, channels.keep_provider, channels.free_split and channels.undo_split; a Watcher holds none and only reads (list_lines, get_line, list_messages, quote, list_domains, get_forwarding and list_send_as need no action). Without the action a call is answered 403 forbidden naming it. receive_from_provider is a provider call and needs none, but no signed-in member may make it: only a key scoped to channels for one workspace (the inbound simulator in development and tests, the provider later) comes in, and a member is refused 403 forbidden. Everyone's own address (C-113): an address is the team's (any member sends from it, and its sender name is the writer's or its own) or someone's own (personal): only its owner sends from it, and whoever the owner lets, until a time or until they take it back (channels_send_as; a yes ends by itself at its time and when the member leaves the team). What a teammate sends that way goes from the owner's address with the owner's name, records who sent it (sentBy), and every yes, use and end is written to the audit. What arrives becomes a conversation (C-074): the message is kept, then handed by key to contacts (the person behind the address, found or made with consent unknown) and conversations.open, as the workspace's Owner, with the message's own ID as the reference so a second hand-over adds nothing. A reply that is only stop or unsubscribe (its first line, or its subject when it has no words) is honoured at once as a stop for email through contacts, and the person is told on the line they wrote to; it opens no conversation. Every other message, a bounce or an out-of-office included, opens or joins the conversation on that line and address. A message from someone who asked not to be contacted by email is kept and flagged. Without contacts the conversation is on the address alone and a stop is not honoured, so it is a conversation; without conversations the message is kept here. A message that answers an email sent on the line (C-023) is told to conversations (conversations.link_reply) with that email and what it was taken as, a stop or an unsubscribe included: the reply headers (In-Reply-To, then References) are matched to the provider's ID of an email sent on that line, and a reply with no headers answers the newest email sent to that address on that line before it came. channels.get_message says that a message is the account's own and which way it went, so another package keeps a reference to nothing of another account's (404 otherwise). Mail that reads well (C-112): an email may come with its HTML, its attachments (names, kinds and sizes; their content stays with the provider) and the provider's checks of it (spam, a virus, whether the sender's domain was confirmed). Its HTML is cleaned on the server into Reach's own blocks (text, headings, lists as lines, links with the address they really go to, a picture as its words only, never its address) and everything else is dropped: scripts, styles, frames, forms' controls, hidden text, tracking pixels, attributes and characters that reorder text; the history a reply repeats is folded out of the blocks; a plain-text mail's quoted lines are folded the same way. A mail the provider marks as a virus is ignored and nothing of it is kept. A mail the provider marks as spam is handed over as spam, makes nobody a contact and asks nothing of them, unless the team said that address is not spam (asked of contacts by key). A sender the provider could not confirm is said so in the conversation. Real mail (C-098): the inbound-mail extension, which reads each mail BuffCore proved once, asks channels.take_mail by key with the addresses the provider delivered it to (the envelope, not the To header, since forwarded mail keeps its original To). Each address that is an email line of a workspace takes the mail by the path above, as that workspace; an address that is no line is passed over. Only that extension's own caller comes in: a key scoped to channels for one workspace is refused, so one workspace's provider can never post onto another's lines. Keep using Gmail or Outlook (C-099): her mailbox forwards new mail to her Reach address (the oldest email line of the workspace that is on none of its own domains), and nothing logs in to a mailbox or keeps a password. channels.get_forwarding says where that stands for the mailbox she names: the Reach address, Gmail's confirmation code once its email reached the address (read from Google's forwarding sender, only when the provider did not flag it as spam or as unconfirmed, and shown for the mailbox its subject names), how the latest test email went (none, sent and not back yet, or back) and the line once kept. channels.test_forwarding sends a test email from the Reach address to her mailbox by the same door every send uses, so it reaches only where that address may send (its owner's own address, until a domain of its own is ready); its subject carries a random token, and the copy that comes back through her forwarding is known by it, however her provider changed the rest of the subject. Gmail's confirmation and a test that came back are kept (marked with the providerId reach:forwarding) but open no conversation. channels.keep_forwarding keeps the line as forwarded from her mailbox and provider (channels_line.forwarded_from and forwarded_via, shown only to the workspace) once the latest test to that mailbox came back; it stays the mailbox and provider it was tested with, so the same again changes nothing and another is refused. Mail to her own domain (C-101): channels.receive_here (the Owner's) asks for mail to come in to Reach on the whole domain or on a subdomain that is Reach's alone, and answers the MX record the email service gives, not seen yet; only an email service that receives (Amazon SES) offers it, and a mail server by SMTP keeps its own mail. The same check that looks for the sending records looks for it, apart from them: it never decides whether sending is ready. It is right once it is there and no other mail record is beside it; it is not seen yet for up to an hour from when it was asked for, whether it is missing or the old one is still seen (a deleted record can still be cached), then wrong, naming by host what is left. A whole domain that already gets mail at a provider is refused until `replace` says she knows that mail stops going there; channels.mail_at says where it goes today before anything changes, every record (older Google Workspace has five, Zoho three). Every one of the provider's mail records is then kept as the undo, in rows of their own kind (purpose undo) beside the receiving record (purpose receive) in channels_domain_record, since real DNS no longer has them once she has replaced them, and asking again never takes them away. A subdomain is one plain name that the domain's sending records do not use (`mail` is refused with a plain reason: sending's bounce address has an MX there). On a subdomain every line's address lands there (`maya@help.her-domain` reaches the line `maya@her-domain`, each member's own and each shared one, teammates' included); what a line sends still comes from the main domain, with a Reply-To on the subdomain once its record is right; addresses on the main domain stay with its present provider. Mail arrives by channels.take_mail above: an address that is a line takes it; an address nobody made lands in the team's first shared address when the domain's catch-all is on (channels.set_catch_all, a Teammate's, channels_domain.catch_all, off by default), and otherwise is returned to the sender with a plain bounce, only to a sender the provider confirmed that it did not call spam or a virus, and never to a mail daemon or a no-reply address; take_mail answers how many lines took it and, when any, how many were returned. channels.list_domains says all of this on each domain (catchAll, and receive with its way, host, state, the kept undo and its provider); landsInReach (domain-view) is whether mail to the whole domain lands in Reach, for C-124's check. Keeping Google Workspace, Microsoft 365 or Zoho for some inboxes (C-117): the domain's mail stays at the provider, nothing at its records changes, and the provider passes on, server to server, only the addresses she brings to Reach and a test address, to C-101's one receive host (R2's inbound mail takes it by its envelope recipients). channels.keep_provider (the Owner's; the provider is found from the domain's mail records) keeps the addresses that stay at the provider (rows of purpose kept, so Reach never claims one, even if mail for it arrives) and the route (one row of purpose route: the provider's family, the host, what she pastes, the test address, when the test went, its last check and when she freed the addresses up); the route names only the addresses that come here and the test address, as a pattern (Google, Microsoft) or a list (Zoho), so any other address stays answered by the provider and nothing is dropped silently. The order never bounces mail: the route first, then channels.test_split (a Teammate's; Reach's own sending from a shared address, only once sending is ready) to the test address, an address nobody has, then channels.free_split (the Owner's, only once the test came through). The test arrived when mail to its address comes in by take_mail (it opens no conversation and nothing is sent back for it), was returned when the provider reports the send bounced, and is lost when nothing came an hour after it went. channels.undo_split (the Owner's) forgets the route and the kept addresses. list_domains says it as split (family, host, route, test, state: steps, waiting, failed, free or on, why, kept). receive_here is refused while it is kept. Reach's console (C-128) reads two operator-only routes (the Owner role, never a workspace member): channels.list_workspace_activity (offered to reach; for every workspace with an address or a message, how many addresses of its own it has, those on one of its domains so the shared one is not counted, and the time of its last send and last receive; counts and times only) and channels.list_workspace_lines (one workspace's own addresses oldest first with whose each is, what it is for and whether its domain is ready, the first domain still being checked and the shared address; an audited read of contact data). Sending health (C-130): channels.list_sending_counts (offered to reach; the Owner and Support operator roles; for every workspace that sent email since a time, how many emails went each day in a named time zone and how many of them bounced or were marked as spam; counts only, never an address or a message's words). Mail that comes from her (C-139): every email carries a sender name, its owner's on someone's own address and the business's (asked of reach.get_site) on a shared one, or the writer's when it signs as the writer. A marketing or update email given its one-click unsubscribe address (send's `unsubscribe`) carries List-Unsubscribe and List-Unsubscribe-Post (RFC 8058) when the address is https; transactional mail carries none. A domain's records come from the email service that is on, asked at each use: Amazon SES's own (three DKIM, the bounce address's MX and SPF, Reach's DMARC) or the two Resend and a mail server ask for (channels_domain.service: ses, resend or smtp, and records_at, when they were taken). Only with SES does mail go from her own address once ready; Resend and a mail server send from their own address with her name (list_domains says it as `server`, and channels.sending_from, offered to reach, says it before any domain is named, C-144). When the service changes between SES and the others, list_domains says `again`, the next Check takes the new records (they get their hour, as new ones do) and her addresses on it hold until they are found; the daily recheck leaves such a domain to her. get_message also says the message's subject, so a reply answers it.",
  requires: { buffcore: '0.8.16' },
  reads: ['content', 'contact'],
  hosts: [],
  // What other packages may ask for or do by key; all of it works with no other package installed.
  offers: [
    addLine,
    listDomains,
    listLines,
    listMessages,
    getMessage,
    messageOpens,
    quote,
    send,
    takeMail,
    listWorkspaceActivity,
    listSendingCounts,
    sendingFrom,
  ].map(offer),
  // What it asks of other packages when they are there, to make what arrives a conversation.
  uses: [
    'contacts.find',
    'contacts.is_not_spam',
    'contacts.upsert',
    'contacts.can_send',
    'contacts.record_consent',
    'conversations.open',
    // What a reply answered, by the email it was an answer to (C-023). Optional.
    'conversations.link_reply',
    // The business's name, which a shared address's mail carries as its sender (C-139). Optional.
    'reach.get_site',
  ],
  entities: [LineEntity, MessageEntity, DomainEntity, DomainRecordEntity, SendAsEntity],
  migrations,
  routes,
  jobs: [recheckReadyDomains, checkReadyDomain],
  settings: z.object({
    footer: z.string().trim().max(300).nullable().default(null),
  }),
  events: {
    'channels.message_status': {
      subject: 'message',
      props: {
        account: 'id',
        channel: LINE_KINDS,
        direction: DIRECTIONS,
        status: MESSAGE_STATUSES,
      },
    },
  },
  contributes: [
    ...privacy,
    forgetting,
    // Mail from outside is no one's to approve: it runs. Who may call it is the handler's door.
    defaultRules.add(
      { action: offer(takeMail), do: 'run' },
      // A flow her product starts (C-135) sends after the gate, as a member's flow does. `send` is
      // offered at no door, so no key or AI client reaches it this way.
      { action: offer(send), who: ['machines'], do: 'run' },
    ),
  ],
  catalog: { en, es },
});
