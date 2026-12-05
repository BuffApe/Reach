/**
 * What a flow's steps may do with the product's own authority (C-135): the action keys its activation
 * allows, kept when it is turned on. A send looks the person up, asks for consent, frames the email with
 * its line and link, meters it and sends it; a decide step checks a tag or an open; a tag, an update and
 * an alert each take their one action; a nudge checks what the person did and whether they replied.
 * `channels` hands an email to the mail service inside the send, which BuffCore's seam allows only with
 * `server.send_mail` (EXTENSIONS.md, Product-started flows).
 */
export const FLOW_KEYS = [
  'server.send_mail',
  'contacts.find',
  'contacts.can_send',
  'contacts.preference_link',
  'contacts.add_tag',
  'contacts.update_person',
  'contacts.event_facts',
  'channels.list_lines',
  'channels.list_domains',
  'channels.send',
  'channels.message_opens',
  'conversations.alert',
  'conversations.playbook_replies',
  'notifications.notify',
  'reach.get_site',
  'reach.get_balance',
  'reach.reserve_balance',
  'reach.settle_balance',
] as const;

/**
 * What one email her product asks for may do with the product's authority (C-137): look the person up,
 * check they haven't asked to stop, frame the email with its line and link, meter it and send it, and
 * let `channels` hand it to the mail service (`server.send_mail`). Nothing else.
 */
export const SEND_KEYS = [
  'server.send_mail',
  'contacts.find',
  'contacts.can_send',
  'contacts.preference_link',
  'channels.list_lines',
  'channels.list_domains',
  'channels.send',
  'reach.get_site',
  'reach.get_balance',
  'reach.reserve_balance',
  'reach.settle_balance',
] as const;

/**
 * What a stored activation allows (C-135), with the mail service wherever it allows `channels.send`: a
 * flow turned on before `server.send_mail` was in `FLOW_KEYS` keeps sending without being turned on again.
 */
export const allowedOf = (stored: readonly string[] | null | undefined): string[] => {
  const keys = [...(stored ?? [])];
  return keys.includes('channels.send') && !keys.includes('server.send_mail')
    ? [...keys, 'server.send_mail']
    : keys;
};
