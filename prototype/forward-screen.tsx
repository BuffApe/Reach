/** Keep using Gmail or Outlook (C-099): the store's page mapped onto the view. */
import { useEffect, useState } from 'react';
import { ForwardView } from '../apps/app/src/screens/ForwardView.tsx';
import type { LineRow } from '../apps/app/src/screens/LinesView.tsx';
import { forwarded, type Provider, providerOf, providers, reachAddress } from './data/forward.ts';
import { domain as sample } from './data/people.ts';
import { FORWARDED } from './lines-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { lineOwnerOf, viewerOf } from './sendas-owner.ts';
import type { Page } from './store.ts';

/** Say "Copied" for a few seconds, as the domain's records do. */
const COPIED_MS = 5000;

/** Her replies go out as her own address when it is on her verified domain (C-097), else from Reach's. */
function repliesOf(page: Page, c: Common): string {
  const from = page.forward.from.trim();
  const own = (page.domain.name.trim() || sample.name).toLowerCase();
  return page.domain.status === 'ready' && from.toLowerCase().endsWith(`@${own}`)
    ? c.t('app.forward.replies.own', { address: from })
    : c.t('app.forward.replies.reach');
}

/** The forwarded line on Lines, once kept: her mailbox, from where, and that it is hers. */
export function forwardedRow(page: Page, c: Common): LineRow[] {
  const f = page.forward;
  if (!f.kept || !f.provider) return [];
  const me = viewerOf(page);
  return [
    {
      id: FORWARDED,
      address: f.from.trim(),
      purpose: c.t('app.lines.forwardedFrom', {
        provider: c.t(`app.forward.provider.${f.provider}`),
      }),
      status: 'ready',
      owner: me ? lineOwnerOf(page, { kind: 'member', member: me }) : undefined,
    },
  ];
}

export function ForwardScreen({
  page,
  dispatch,
  c,
}: {
  page: Page;
  dispatch: Dispatch;
  c: Common;
}) {
  const { t } = c;
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);
  const f = page.forward;
  const info = providerOf(f.provider);
  const name = (id: Provider) => t(`app.forward.provider.${id}`);
  return (
    <ForwardView
      providers={providers.map((p) => ({ id: p.id, label: name(p.id) }))}
      provider={
        info
          ? {
              id: info.id,
              label: name(info.id),
              family: info.family,
              confirms: info.confirms,
              m365: info.id === 'm365',
            }
          : undefined
      }
      from={f.from}
      reach={reachAddress}
      code={f.code ? forwarded.code : undefined}
      replies={repliesOf(page, c)}
      test={f.test}
      kept={f.kept}
      copied={copied}
      load={c.load}
      offline={c.offline}
      onClose={c.go('lines')}
      onRetry={c.onRetry}
      onProvider={(id) => dispatch({ type: 'forward-provider', provider: id as Provider | null })}
      onFrom={(from) => dispatch({ type: 'forward-from', from })}
      onSettings={
        info?.settings
          ? () => {
              if (typeof window !== 'undefined') window.open(info.settings, '_blank', 'noopener');
            }
          : undefined
      }
      onCopy={(text) => {
        void navigator.clipboard?.writeText(text).catch(() => {});
        setCopied(true);
      }}
      onTest={() => dispatch({ type: 'forward-test' })}
      onKeep={() => dispatch({ type: 'forward-keep' })}
    />
  );
}
