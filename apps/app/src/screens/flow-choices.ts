import { useShell } from '@buffcore/app-shell';
import { useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getRecipeChoices } from 'flows-extension/contract';
import { listTemplates } from 'flows-extension/template-contract';
import { defaultLine } from 'flows-extension/template-page';
import type { Choices } from './flow-rows.ts';

const NO_CHOICES: Choices = { events: [], messages: [] };

/**
 * What a recipe offers: the events it may start from, the emails Reach wrote, and her own
 * templates (C-135), which a Send step picks first; and her email addresses, which its Sent from
 * picks (C-144), with the one a step goes from when it names none. A template list that fails
 * leaves Reach's.
 */
export function useChoices() {
  const { api } = useShell();
  const fixed = useRoute(api, getRecipeChoices, {});
  const mine = useRoute(api, listTemplates, {});
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const email = (lines.data?.items ?? []).filter(
    (one) => one.kind === 'email' && one.status === 'active',
  );
  const choices: Choices = {
    ...(fixed.data ?? NO_CHOICES),
    templates: (mine.data?.templates ?? []).map((x) => ({
      id: x.id,
      name: x.name,
      purpose: x.purpose,
      channel: x.channel,
      opening: x.opening,
      lineId: x.lineId,
    })),
    lines: email.map((one) => ({ id: one.id, address: one.address })),
    fallbackLine: defaultLine(email)?.id,
  };
  return {
    choices,
    data: fixed.data,
    isPending: fixed.isPending,
    isError: fixed.isError,
    refetch: () => {
      void mine.refetch();
      return fixed.refetch();
    },
  };
}
