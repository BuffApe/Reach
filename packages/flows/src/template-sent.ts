import type { Ctx } from '@buffcore/server';
import type { z } from 'zod';
import { want } from './flow-step.ts';
import { SendRequestEntity } from './send-entity.ts';
import type { sentFrom } from './template-contract.ts';

type Sent = z.infer<typeof sentFrom>;

/** What her product sent from a template (C-137): the newest, and how many. */
export async function productLast(ctx: Ctx, accountId: string, templateId: string) {
  const where = { accountId, templateId, status: 'sent' as const };
  const latest = await ctx.em.findOne(SendRequestEntity, where, {
    orderBy: { sentAt: 'desc', id: 'desc' },
  });
  if (!latest) return null;
  return {
    at: latest.sentAt ?? latest.createdAt,
    count: await ctx.em.count(SendRequestEntity, where),
    person: latest.personId,
  };
}

interface FlowSent {
  flow_id: string;
  name: string;
  subject_id: string;
  at: Date;
  n: number;
}

/** What each flow sent from it: the newest, to whom, and how many. */
const flowsSent = (ctx: Ctx, accountId: string, templateId: string) =>
  ctx.em.execute<FlowSent[]>(
    `select distinct on (r."flow_id") r."flow_id", f."name", r."subject_id", s."at",
       (count(*) over (partition by r."flow_id"))::int as "n"
     from "flows_run_step" s
     join "flows_run" r on r."id" = s."run_id"
     join "flows_flow" f on f."id" = r."flow_id"
     where s."account_id" = ? and s."template_id" = ? and s."reason" = 'sent'
     order by r."flow_id", s."at" desc`,
    [accountId, templateId],
  );

/** A person's name as `contacts` says it, asked by key; none when it can't say. */
async function nameOf(ctx: Ctx, id: string): Promise<string | null> {
  const found = await want<{ name: string | null; email: string | null }>(ctx, 'contacts.find', {
    query: { id },
  });
  return 'done' in found ? found.done.name || found.done.email || null : null;
}

/**
 * Where a template's emails came from (C-137): her product's, then each flow's, each with how many,
 * when the newest went and to whom by name, for Last sent.
 */
export async function sentFromTemplate(
  ctx: Ctx,
  accountId: string,
  templateId: string,
): Promise<Sent> {
  const product = await productLast(ctx, accountId, templateId);
  const flows = await flowsSent(ctx, accountId, templateId);
  return {
    product: product
      ? {
          at: product.at.toISOString(),
          count: product.count,
          to: await nameOf(ctx, product.person),
        }
      : null,
    flows: await Promise.all(
      flows.map(async (row) => ({
        id: row.flow_id,
        name: row.name,
        at: new Date(row.at).toISOString(),
        count: row.n,
        to: await nameOf(ctx, row.subject_id),
      })),
    ),
  };
}
