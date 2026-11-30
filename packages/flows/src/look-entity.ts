import { defineEntity, type InferEntity, p, primaryId } from '@buffcore/db';
import { LOGO_FROM, SIGNATURE_KINDS, STYLES } from './look-vocabulary.ts';

/**
 * A layout: the brand frame of the emails sent from the lines on one domain. `domainId` is the
 * domain `channels` knows by that ID; none is the layout of the shared address the business sends
 * from until its own is ready. A domain with no row uses the default, drawn from the site profile.
 */
export const LayoutEntity = defineEntity({
  name: 'FlowsLayout',
  tableName: 'flows_layout',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    domainId: p.uuid().nullable(),
    name: p.text(),
    style: p.enum(STYLES),
    logo: p.boolean(),
    logoFrom: p.enum(LOGO_FROM),
    /** The file the owner picked, by name; only read when `logoFrom` is `file`. */
    logoFile: p.text().nullable(),
    updatedAt: p.datetime(),
  },
  uniques: [
    { name: 'flows_layout_account_id_domain_id_unique', properties: ['accountId', 'domainId'] },
  ],
});

/**
 * A signature: the words that end an email. It belongs to a person (a member of the workspace) or to
 * a line; a line's wins over its owner's, so a shared address signs as itself.
 */
export const SignatureEntity = defineEntity({
  name: 'FlowsSignature',
  tableName: 'flows_signature',
  properties: {
    id: primaryId(),
    accountId: p.uuid().index(),
    ownerKind: p.enum(SIGNATURE_KINDS),
    ownerId: p.uuid(),
    body: p.text(),
    updatedAt: p.datetime(),
  },
  uniques: [
    {
      name: 'flows_signature_account_id_owner_kind_owner_id_unique',
      properties: ['accountId', 'ownerKind', 'ownerId'],
    },
  ],
});

export type Layout = InferEntity<typeof LayoutEntity>;
export type Signature = InferEntity<typeof SignatureEntity>;
