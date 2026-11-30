/** Layouts and signatures (C-088): the store's look mapped onto the views. */
import { LookItemView } from '../apps/app/src/screens/LookItemView.tsx';
import { LookView } from '../apps/app/src/screens/LookView.tsx';
import {
  LOGO_FILE,
  layoutById,
  layouts,
  type SignatureRec,
  signatureById,
  signatures,
} from './data/look.ts';
import { addressLine, oneLine } from './email-parts.ts';
import { layoutNow, signatureNow } from './look-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** Which emails a signature ends, in words: every one she sends, or the ones from a shared line. */
const signedBy = (owner: SignatureRec['owner'], c: Common) =>
  owner.kind === 'line'
    ? c.t('app.look.signedBy.line', { name: owner.name })
    : c.t('app.look.signedBy.person');

export function LookScreen({ page, dispatch, c }: Props) {
  const s = page.reaches.look;
  return (
    <LookView
      layouts={layouts.map((l) => ({
        id: l.id,
        name: layoutNow(s, l.id)?.name ?? l.name,
        style: layoutNow(s, l.id)?.color ?? l.color,
        help:
          l.lines.length > 0
            ? c.t('app.look.usedBy.domain', { domain: l.domain, count: l.lines.length })
            : c.t('app.look.usedBy.shared'),
      }))}
      signatures={signatures.map((x) => ({
        id: x.id,
        name: x.owner.name,
        // A shared line wears the workspace's mark, the business its layout is named for.
        ...(x.owner.kind === 'line'
          ? { mark: layoutNow(s, 'layout-main')?.name ?? x.owner.name }
          : {}),
        help: c.t('app.look.sigRow', {
          first: (signatureNow(s, x.id) ?? x.body).split('\n')[0] ?? '',
          used: signedBy(x.owner, c),
        }),
      }))}
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      onOpen={(id) => dispatch({ type: 'look-open', id })}
    />
  );
}

export function LookItemScreen({ page, dispatch, c }: Props) {
  const s = page.reaches.look;
  const layout = layoutNow(s, s.open);
  const sig = signatureById(s.open);
  const kind = layout ? 'layout' : 'signature';
  const saved = layout
    ? layout.name === s.name &&
      layout.color === s.color &&
      layout.logo === s.logo &&
      layout.logoFrom === s.logoFrom
    : signatureNow(s, s.open) === s.body;
  const owner = sig?.owner;
  const base = layoutById('layout-main');
  const main = layoutNow(s, 'layout-main');
  const lines = new Intl.ListFormat(c.locale, { style: 'long', type: 'conjunction' }).format(
    layout?.lines ?? [],
  );
  const usedBy = layout
    ? layout.lines.length > 0
      ? c.t('app.look.usedBy.domain', { domain: layout.domain, count: layout.lines.length })
      : c.t('app.look.usedBy.shared')
    : owner
      ? signedBy(owner, c)
      : '';
  const saveNote = layout
    ? layout.lines.length > 0
      ? c.t('app.look.saveNote.layout', { lines })
      : c.t('app.look.saveNote.shared')
    : owner?.kind === 'line'
      ? c.t('app.look.saveNote.line', { name: owner.name })
      : c.t('app.look.saveNote.person');
  const hasBefore = layout ? s.before.layouts[s.open] : s.before.signatures[s.open] !== undefined;
  return (
    <LookItemView
      kind={kind}
      name={layout ? s.name : (owner?.name ?? '')}
      style={layout ? s.color : (main?.color ?? base?.color ?? 'bold')}
      logo={layout ? s.logo : (main?.logo ?? true)}
      logoFrom={layout ? s.logoFrom : (main?.logoFrom ?? 'site')}
      logoFile={LOGO_FILE}
      brand={layout ? s.name : (main?.name ?? base?.name ?? '')}
      signature={layout ? oneLine(signatureNow(s, 'sig-maya') ?? '') : s.body}
      usedBy={usedBy}
      saveNote={saveNote}
      address={addressLine(page)}
      saved={s.justSaved}
      changed={!saved}
      load={c.load}
      offline={c.offline}
      onBack={c.go('look')}
      onRetry={c.onRetry}
      onName={(text) => dispatch({ type: 'look-name', text })}
      onStyle={(color) => dispatch({ type: 'look-color', color })}
      onLogo={() => dispatch({ type: 'look-logo' })}
      onLogoFrom={() => dispatch({ type: 'look-logo-from' })}
      onSignature={(text) => dispatch({ type: 'look-body', text })}
      onSave={() => dispatch({ type: 'look-save' })}
      onUndo={hasBefore ? () => dispatch({ type: 'look-undo' }) : undefined}
      onAddress={c.go('postal')}
    />
  );
}
