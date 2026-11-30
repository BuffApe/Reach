import { findPeople } from '@buffcore/modules/identity';
import { type Ctx, forbidden } from '@buffcore/server';
import type { z } from 'zod';
import { businessName } from './flow-business.ts';
import { want } from './flow-step.ts';
import type { layoutRow, look, signatureRow } from './look-contract.ts';
import { LayoutEntity, SignatureEntity } from './look-entity.ts';
import { LOOK_PAGE } from './look-vocabulary.ts';

type Layout = z.infer<typeof layoutRow>;
type Signature = z.infer<typeof signatureRow>;
type Look = z.infer<typeof look>;

/** The id a screen uses for the shared address's layout, which no domain has. */
export const SHARED = 'shared';

interface Domain {
  id: string;
  name: string;
}
interface Line {
  id: string;
  kind: string;
  address?: string;
}

/** The domain an address is on, in lower case; none for anything that is not an address. */
const domainOf = (address: string | undefined) =>
  address?.includes('@') ? address.split('@').pop()?.toLowerCase() : undefined;

/**
 * How the workspace's emails look: a layout for the shared address and one for each domain `channels` lists, each
 * with the addresses on it (the default drawn from the site profile until she changes it), and the signatures,
 * the caller's own and one for each email line. Domains and lines are asked of `channels` by key; without it
 * there is the shared layout and the caller's signature.
 */
export async function readLook(ctx: Ctx, accountId: string): Promise<Look> {
  const business = await businessName(ctx);
  const domains = await want<{ items: Domain[] }>(ctx, 'channels.list_domains', {
    query: { limit: LOOK_PAGE },
  });
  const listed = await want<{ items: Line[] }>(ctx, 'channels.list_lines', {
    query: { limit: LOOK_PAGE },
  });
  const mine = 'done' in domains ? domains.done.items : [];
  const email = ('done' in listed ? listed.done.items : []).filter((one) => one.kind === 'email');
  const saved = await ctx.em.find(LayoutEntity, { accountId });

  const layout = (domain: Domain | null): Layout => {
    const row = saved.find((one) => (one.domainId ?? null) === (domain?.id ?? null));
    const name = domain?.name.toLowerCase();
    const addresses = email
      .filter((one) =>
        domain
          ? domainOf(one.address) === name
          : !mine.some((d) => d.name.toLowerCase() === domainOf(one.address)),
      )
      .map((one) => one.address as string);
    return {
      id: domain?.id ?? SHARED,
      domainId: domain?.id ?? null,
      domain: domain?.name ?? null,
      name: row?.name ?? (domain ? (business ?? domain.name) : ctx.t('flows.look.shared')),
      style: row?.style ?? 'plain',
      logo: row?.logo ?? false,
      logoFrom: row?.logoFrom ?? 'site',
      logoFile: row?.logoFile ?? null,
      lines: addresses,
      saved: row !== undefined,
    };
  };

  const words = await ctx.em.find(SignatureEntity, { accountId });
  const wordsOf = (kind: 'person' | 'line', id: string) =>
    words.find((one) => one.ownerKind === kind && one.ownerId === id)?.body;
  const me = (ctx.actor as NonNullable<Ctx['actor']>).id;
  const [person] = await findPeople(ctx.em, [me]);
  const signatures: Signature[] = [
    {
      id: me,
      kind: 'person',
      name: person?.name ?? '',
      body: wordsOf('person', me) ?? [person?.name, business].filter(Boolean).join('\n'),
      saved: wordsOf('person', me) !== undefined,
    },
    ...email.map((one) => ({
      id: one.id,
      kind: 'line' as const,
      name: one.address ?? '',
      body: wordsOf('line', one.id) ?? (business ? ctx.t('flows.look.team', { business }) : ''),
      saved: wordsOf('line', one.id) !== undefined,
    })),
  ];
  return { layouts: [layout(null), ...mine.map(layout)], signatures };
}

/** A person's signature is their own: nobody signs for another. */
export function refuseOthers(ctx: Ctx, personId: string): void {
  if ((ctx.actor as NonNullable<Ctx['actor']>).id !== personId) throw forbidden();
}
