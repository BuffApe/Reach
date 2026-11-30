import { AiInputRejected, AiUnavailable, run } from '@buffcore/modules/ai';
import type { Ctx } from '@buffcore/server';
import { want } from './flow-step.ts';
import type { KeptStep } from './playbook-vocabulary.ts';
import { stepKey } from './playbook-vocabulary.ts';
import { WELCOME } from './playbook-welcome.ts';
import type { WelcomeDraft } from './welcome-purpose.ts';

interface Site {
  profile: { businessName: string; line: string; tone: string } | null;
}

interface Knowledge {
  items: { type: string; text: string }[];
}

const scrub = (text: string) =>
  text
    .replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '')
    .replace(/\+?\d[\d\s().-]{6,}\d/g, '')
    .trim()
    .slice(0, 500);

export async function welcomeDraft(ctx: Ctx, business: string) {
  const [site, known] = await Promise.all([
    want<Site>(ctx, 'reach.get_site', {}),
    want<Knowledge>(ctx, 'knowledge.recall', {
      query: { question: ctx.t('flows.playbook.welcome.knowledgeQuestion'), limit: 4 },
    }),
  ]);
  const profile = 'done' in site ? site.done.profile : null;
  const input = {
    business: scrub(business),
    line: scrub(profile?.line ?? ''),
    tone: scrub(profile?.tone ?? ''),
    knowledge:
      'done' in known
        ? known.done.items.filter((item) => item.type !== 'memory').map((item) => scrub(item.text))
        : [],
    language: ctx.locale,
  };
  try {
    const { output, fallbackUsed } = await run<WelcomeDraft>(ctx, {
      purpose: 'flows.write_welcome_series',
      input,
    });
    if (fallbackUsed) return undefined;
    // The purpose returns one email for each of the three seeded mail steps, in order.
    return new Map(
      output.emails.map((mail, i): [string, KeptStep] => {
        const id = `mail-${i + 1}`;
        return [
          id,
          {
            id,
            title: ctx.t(stepKey(WELCOME, 'sendTitle'), { subject: mail.subject.trim() }),
            body: ctx.t(stepKey(WELCOME, 'greeting'), { body: mail.body.trim() }),
          },
        ];
      }),
    );
  } catch (error) {
    if (error instanceof AiInputRejected || error instanceof AiUnavailable) return undefined;
    throw error;
  }
}
