import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { getPostalAddress } from 'flows-extension/contract';
import { getLook, saveLayout, saveSignature } from 'flows-extension/look-contract';
import { useState } from 'react';
import type { LookItemViewProps } from './LookItemView.tsx';
import type { LookViewProps } from './LookView.tsx';
import { type LayoutItem, layoutFor, oneLine, type SignatureItem } from './look-frame.ts';
import { loadOf } from './topics.ts';

/** Which emails a signature ends, in words: every one she sends, or the ones from a shared line. */
const signedBy = (t: ReturnType<typeof useT>, one: SignatureItem) =>
  one.kind === 'line'
    ? t('app.look.signedBy.line', { name: one.name })
    : t('app.look.signedBy.person');

/** Layouts and signatures: each layout with the domain and addresses it frames, and who signs. */
export function useLook(): Pick<LookViewProps, 'layouts' | 'signatures' | 'load' | 'onRetry'> {
  const t = useT();
  const { api } = useShell();
  const read = useRoute(api, getLook, {});
  const look = read.data;
  // A shared line's signature wears the workspace's mark: her own domain's layout is named for it.
  const team = look?.layouts.find((one) => one.domain !== null)?.name;
  return {
    layouts: (look?.layouts ?? []).map((one) => ({
      id: one.id,
      name: one.name,
      style: one.style,
      help:
        one.domain === null
          ? t('app.look.usedBy.shared')
          : t('app.look.usedBy.domain', { domain: one.domain, count: one.lines.length }),
    })),
    signatures: (look?.signatures ?? []).map((one) => ({
      id: one.id,
      name: one.name,
      ...(one.kind === 'line' ? { mark: team ?? one.name } : {}),
      help: t(one.saved ? 'app.look.sigRow' : 'app.look.sigRow.unset', {
        first: one.body.split('\n')[0] ?? '',
        used: signedBy(t, one),
      }),
    })),
    load: loadOf(read.isPending, read.isError),
    onRetry: () => void read.refetch(),
  };
}

/** What she is changing in one layout or signature, kept until she saves. */
interface Typed {
  id: string;
  name: string;
  style: LayoutItem['style'];
  logo: boolean;
  logoFrom: LayoutItem['logoFrom'];
  body: string;
}

/**
 * One layout or signature (`id`): what she types is kept here until she saves, and the sample email shows it as
 * she types. Saving says which addresses it changes; after it she can go back to what it was before.
 */
export function useLookItem(id: string): Omit<LookItemViewProps, 'onBack' | 'onAddress'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, getLook, {});
  const postal = useRoute(api, getPostalAddress, {});
  const stale = [getLook.path];
  const putLayout = useAction(api, saveLayout, stale);
  const putSignature = useAction(api, saveSignature, stale);
  const [typed, setTyped] = useState<Typed | null>(null);
  const [saved, setSaved] = useState(false);
  const [before, setBefore] = useState<Typed | null>(null);

  const look = read.data;
  const layout = look?.layouts.find((one) => one.id === id);
  const sig = look?.signatures.find((one) => one.id === id);
  const fromRow: Typed = {
    id,
    name: layout?.name ?? '',
    style: layout?.style ?? 'plain',
    logo: layout?.logo ?? false,
    logoFrom: layout?.logoFrom ?? 'site',
    body: sig?.body ?? '',
  };
  const now = typed?.id === id ? typed : fromRow;
  const type = (over: Partial<Typed>) => {
    setTyped({ ...now, ...over });
    setSaved(false);
  };

  const lines = new Intl.ListFormat(locale, { style: 'long', type: 'conjunction' }).format(
    layout?.lines ?? [],
  );
  // A signature is shown in the layout of the domain it goes from; a person's, in the first domain's.
  const frame: LayoutItem | undefined =
    layout ?? layoutFor(look, sig?.kind === 'line' ? sig.name : undefined);
  const mine = look?.signatures.find((one) => one.kind === 'person' && one.saved);
  const kind = layout ? 'layout' : 'signature';
  const changed = layout
    ? now.name.trim() !== '' &&
      (now.name.trim() !== layout.name ||
        now.style !== layout.style ||
        now.logo !== layout.logo ||
        now.logoFrom !== layout.logoFrom)
    : now.body.trim() !== '' && (!sig?.saved || now.body !== sig.body);
  const failed =
    read.isError || putLayout.isError || putSignature.isError || (!!look && !layout && !sig);

  /** Save one set of words as the layout or signature, and say what it was before. */
  const put = (words: Typed, undo: boolean) => {
    if (putLayout.isPending || putSignature.isPending) return;
    const done = () => {
      setSaved(!undo);
      // A signature she never saved has nothing to go back to; a layout goes back to the one it had.
      setBefore(undo || (sig && !sig.saved) ? null : fromRow);
      setTyped(undo ? null : words);
    };
    if (layout) {
      putLayout.mutate(
        {
          body: {
            domainId: layout.domainId,
            name: words.name.trim(),
            style: words.style,
            logo: words.logo,
            logoFrom: words.logoFrom,
            logoFile: layout.logoFile,
          },
        },
        { onSuccess: done },
      );
    } else if (sig) {
      putSignature.mutate(
        { body: { kind: sig.kind, ownerId: sig.id, body: words.body.trim() } },
        { onSuccess: done },
      );
    }
  };

  return {
    kind,
    name: layout ? now.name : (sig?.name ?? ''),
    style: layout ? now.style : (frame?.style ?? 'plain'),
    logo: layout ? now.logo : (frame?.logo ?? false),
    logoFrom: layout ? now.logoFrom : (frame?.logoFrom ?? 'site'),
    ...(layout?.logoFile
      ? { logoFile: layout.logoFile }
      : frame?.logoFile
        ? { logoFile: frame.logoFile }
        : {}),
    brand: layout ? now.name : (frame?.name ?? ''),
    signature: layout ? oneLine(mine?.body ?? '') : now.body,
    usedBy: layout
      ? layout.domain === null
        ? t('app.look.usedBy.shared')
        : t('app.look.usedBy.domain', { domain: layout.domain, count: layout.lines.length })
      : sig
        ? signedBy(t, sig)
        : '',
    saveNote: layout
      ? layout.domain === null
        ? t('app.look.saveNote.shared')
        : t('app.look.saveNote.layout', { lines })
      : sig?.kind === 'line'
        ? t('app.look.saveNote.line', { name: sig.name })
        : t('app.look.saveNote.person'),
    address: (postal.data?.address ?? '').split('\n').join(', '),
    saved,
    changed,
    load: loadOf(read.isPending, failed),
    onRetry: () => {
      putLayout.reset();
      putSignature.reset();
      void read.refetch();
    },
    onName: (name) => type({ name }),
    onStyle: (style) => type({ style }),
    onLogo: () => type({ logo: !now.logo }),
    // Her own logo file is a reference kept with the layout; until one is, there is nothing to switch to.
    onLogoFrom: () => {
      if (now.logoFrom === 'file') type({ logoFrom: 'site' });
      else if (layout?.logoFile) type({ logoFrom: 'file' });
    },
    onSignature: (body) => type({ body }),
    onSave: () => put(now, false),
    ...(before && saved ? { onUndo: () => put(before, true) } : {}),
  };
}
