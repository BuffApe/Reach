import {
  type AccountDeletion,
  type AccountPeople,
  onDeleteAccount,
  onExportAccount,
} from '@buffcore/modules/privacy';
import type { Ctx } from '@buffcore/server';
import { toDomain } from './domain-view.ts';
import {
  DomainEntity,
  DomainRecordEntity,
  LineEntity,
  MessageEntity,
  SendAsEntity,
  toGrant,
  toLine,
  toMessage,
} from './entity.ts';

/** The account's data export holds its lines, every message on them, and its domains with their records. */
export async function exportChannels(ctx: Ctx, { accountId }: AccountPeople) {
  const [lines, messages, domains, records, grants] = await Promise.all([
    ctx.em.find(LineEntity, { accountId }),
    ctx.em.find(MessageEntity, { accountId }),
    ctx.em.find(DomainEntity, { accountId }),
    ctx.em.find(DomainRecordEntity, { accountId }),
    ctx.em.find(SendAsEntity, { accountId }),
  ]);
  return {
    json: {
      'channels/lines.json': lines.map(toLine),
      // Each yes to send as someone, given and received, with when and how it ended (C-113).
      'channels/send-as.json': grants.map(toGrant),
      'channels/messages.json': messages.map(toMessage),
      'channels/domains.json': domains.map((domain) =>
        toDomain(
          domain,
          records.filter((record) => record.domainId === domain.id),
        ),
      ),
    },
  };
}

/** Deleting an account deletes its lines, messages and domains, inside the deletion's transaction. */
export async function deleteChannels(ctx: Ctx, { accountId }: AccountDeletion) {
  await ctx.em.nativeDelete(SendAsEntity, { accountId });
  await ctx.em.nativeDelete(MessageEntity, { accountId });
  await ctx.em.nativeDelete(LineEntity, { accountId });
  await ctx.em.nativeDelete(DomainRecordEntity, { accountId });
  await ctx.em.nativeDelete(DomainEntity, { accountId });
  return {};
}

export const privacy = [onExportAccount.add(exportChannels), onDeleteAccount.add(deleteChannels)];
