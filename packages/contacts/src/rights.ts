/**
 * What only the Owner may do (C-042): find a person to forget, read what Reach holds of them, ask to
 * forget them, and keep someone during the hold. BuffCore lets any member delete one subject of their
 * workspace; forgetting a person is stricter on purpose, so a Teammate and a Watcher are refused (403
 * forbidden), the two reads included.
 */
export const OWNER_ONLY = [
  'contacts.privacy_find',
  'contacts.privacy_person',
  'contacts.privacy_forget',
  'contacts.privacy_keep',
] as const;

/**
 * What a Teammate may do besides reading: change people, their tags, their kind, answers and topics, merge them,
 * import them, connect and disconnect their Stripe account, make the key their product sends events with, ask for a person's link, and say mail
 * from an address is not spam. A Watcher
 * holds none (C-125). An import's progress is read by whoever may import it (C-007).
 */
export const TEAMMATE = [
  'contacts.upsert',
  'contacts.add_tag',
  'contacts.update_person',
  'contacts.remove_tag',
  'contacts.set_kind',
  'contacts.suggest_kind',
  'contacts.dismiss_kind_suggestion',
  'contacts.record_consent',
  'contacts.add_topic',
  'contacts.change_topic',
  'contacts.remove_topic',
  'contacts.restore_topic',
  'contacts.create_import',
  'contacts.get_import',
  'contacts.connect_stripe',
  'contacts.begin_stripe',
  'contacts.return_stripe',
  'contacts.stop_stripe',
  'contacts.match_column',
  'contacts.start_import',
  'contacts.create_event_source',
  'contacts.revoke_event_source',
  'contacts.send_test_event',
  // Her waitlist records who joined (C-136), as the owner, once they confirm.
  'contacts.record_start',
  'contacts.merge',
  'contacts.undo_merge',
  'contacts.preference_link',
  'contacts.mark_not_spam',
] as const;

export type Action = (typeof OWNER_ONLY)[number] | (typeof TEAMMATE)[number];
