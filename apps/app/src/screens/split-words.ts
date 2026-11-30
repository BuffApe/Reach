/**
 * Keeping a provider for some inboxes (C-117), in words: the addresses kept and coming as a list,
 * and the comp's map of where each lands, before setup and once it works.
 */
import { useLocale, useT } from '@buffcore/i18n/react';
import { listOf } from './formats.ts';
import type { ReceiveRoute } from './ReceiveRoutes.tsx';
import type { SplitAddress, SplitFamily } from './SplitDelivery.tsx';

export const keptOf = (all: readonly SplitAddress[]) =>
  all.filter((a) => a.kept).map((a) => a.address);

export const comingOf = (all: readonly SplitAddress[]) =>
  all.filter((a) => !a.kept).map((a) => a.address);

/** Addresses as one list in her language: "maya@ and sam@", "maya@ y sam@". */
export function useListWords(): (items: readonly string[]) => string {
  const { locale } = useLocale();
  return (items) => listOf(items, locale);
}

/** An address that reads on one line: its hyphens are never a place to break (`reach‑test‑4821@`). */
export const oneLine = (text: string) => text.replace(/-/g, '‑');

/**
 * Where each address lands, as look C's map draws it. Before setup: what comes to Reach, and what
 * stays at the provider with the rest. Once it works: a member's own address to them by face, the
 * shared ones to Shared, and the kept ones with the rest at the provider, which keeps answering for
 * any address it doesn't have, as it does today.
 */
export function useMap(
  p: { addresses: readonly SplitAddress[]; family: SplitFamily },
  working: boolean,
): ReceiveRoute[] {
  const t = useT();
  const list = useListWords();
  const kept = keptOf(p.addresses);
  const here = p.addresses.filter((a) => !a.kept);
  // The provider by its short name ("Google"), as the comp's map says it.
  const rest: ReceiveRoute = {
    addresses: t('app.split.map.rest', { count: kept.length, kept: kept.join(', ') }),
    to: t(`app.split.map.${p.family}`),
  };
  if (!working) {
    const coming = list(here.map((a) => a.address));
    return [...(coming ? [{ addresses: coming, to: t('app.split.map.reach') }] : []), rest];
  }
  const shared = here.filter((a) => !a.face).map((a) => a.address);
  return [
    ...here.flatMap((a) =>
      a.face ? [{ addresses: a.address, to: a.owner ?? a.face.name, face: a.face }] : [],
    ),
    ...(shared.length ? [{ addresses: list(shared), to: t('app.split.shared') }] : []),
    rest,
  ];
}
