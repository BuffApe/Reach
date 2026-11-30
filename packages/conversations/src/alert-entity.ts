import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { PREFERENCE_KINDS } from './alert-vocabulary.ts';

/**
 * One choice a member made about what buzzes their phone (C-024): a kind of alert on or off, or all
 * of them (`all`). A member who never chose has no rows, and everything buzzes. Their devices and
 * quiet hours are BuffCore's (push and notification settings), not kept here.
 */
export const AlertPreferenceEntity = defineEntity({
  name: 'ConversationsAlertPreference',
  tableName: 'conversations_alert_preference',
  uniques: [
    {
      name: 'conversations_alert_preference_member_kind_unique',
      properties: ['accountId', 'memberId', 'kind'],
    },
  ],
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    memberId: p.uuid(),
    kind: p.enum(PREFERENCE_KINDS),
    on: p.boolean(),
  },
});

export type AlertPreference = InferEntity<typeof AlertPreferenceEntity>;
