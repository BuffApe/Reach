import { handle } from '@buffcore/server';
import { askForget, keepPerson } from './forget.ts';
import {
  privacyFind,
  privacyForget,
  privacyKeep,
  privacyList,
  privacyPerson,
} from './forget-contract.ts';
import { findForPrivacy, forgetsOf, listForgets, personForPrivacy } from './forget-views.ts';
import { callerOf, ownerOnly } from './roles.ts';

/**
 * Privacy's person-level routes (C-042). Anyone in the workspace reads where things stand
 * (`privacy_list`); finding a person, reading what Reach holds of them, asking to forget them and
 * keeping them are the Owner's: each is an Owner-only action no other role holds (BuffCore lets any
 * member delete one subject; Reach is stricter).
 */
export const forgetRoutes = [
  handle(privacyList, async (_request, ctx) => listForgets(ctx, await callerOf(ctx))),

  handle(privacyFind, async ({ query }, ctx) =>
    findForPrivacy(ctx, await ownerOnly(ctx, 'contacts.privacy_find'), query),
  ),

  handle(privacyPerson, async ({ params }, ctx) =>
    personForPrivacy(ctx, await ownerOnly(ctx, 'contacts.privacy_person'), params.id),
  ),

  handle(privacyForget, async ({ params }, ctx) => {
    const caller = await ownerOnly(ctx, 'contacts.privacy_forget');
    const [row] = await forgetsOf(ctx, [await askForget(ctx, caller, params.id)]);
    return row as NonNullable<typeof row>;
  }),

  handle(privacyKeep, async ({ params }, ctx) => {
    const caller = await ownerOnly(ctx, 'contacts.privacy_keep');
    const [row] = await forgetsOf(ctx, [await keepPerson(ctx, caller, params.id)]);
    return row as NonNullable<typeof row>;
  }),
];
