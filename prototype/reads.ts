/**
 * Whose phone it is reads only (C-125): a Watcher sees no button their role can't use, and who does
 * it instead, with the Owner's face. Nothing for anyone else.
 */

import { viewerOf } from './sendas-owner.ts';
import { personOf } from './sendas-props.ts';
import type { Page } from './store.ts';

export function readsOnly(page: Page): { readOnly?: true; owner?: ReturnType<typeof personOf> } {
  if (viewerOf(page)?.role !== 'watcher') return {};
  const owner = page.team.members.find((m) => m.role === 'owner');
  return { readOnly: true, ...(owner ? { owner: personOf(owner) } : {}) };
}
