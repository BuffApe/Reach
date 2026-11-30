import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useRoute } from '@buffcore/sdk/react';
import { listTemplates } from 'flows-extension/template-contract';
import { PURPOSES } from 'flows-extension/template-page';
import type { TemplatesViewProps } from './TemplatesView.tsx';
import { rowWords } from './templates-words.ts';
import { loadOf } from './topics.ts';

/** The templates by what they are for, each with what it last sent and the flows that use it. */
export function useTemplates(): Pick<TemplatesViewProps, 'groups' | 'load' | 'onRetry'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, listTemplates, {});
  const all = read.data?.templates ?? [];
  return {
    groups: PURPOSES.map((purpose) => ({
      purpose,
      rows: all
        .filter((one) => one.purpose === purpose)
        .map((one) => ({ id: one.id, name: one.name, last: rowWords(t, locale, one) })),
    })).filter((group) => group.rows.length > 0),
    load: loadOf(read.isPending, read.isError),
    onRetry: () => void read.refetch(),
  };
}
