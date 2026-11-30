import { useT } from '@buffcore/i18n/react';
import { Button, SettingRow, Switch, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ChoiceChips } from '../../../../design/components/ChoiceRows.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { EmailPreview } from './EmailPreview.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

export type LookStyle = 'bold' | 'soft' | 'plain';

export interface LookItemViewProps {
  /** A layout (the frame) or a signature (who signs). */
  kind: 'layout' | 'signature';
  /** Its name; a signature's is its owner, a person or a line, and is not edited. */
  name: string;
  style: LookStyle;
  logo: boolean;
  /** Where the logo comes from: her site profile, or a file she picked. */
  logoFrom: 'site' | 'file';
  /** The file she picked, by name. */
  logoFile?: string;
  /** The business as the sample email's header shows it, for a signature too. */
  brand: string;
  /** The signature's words. */
  signature: string;
  /** Which domain and addresses, or which emails, use it, in words. */
  usedBy: string;
  /** What saving changes, before she saves: which addresses, what is already scheduled. */
  saveNote: string;
  /** Her postal address as it will print, or empty when it is not given yet (C-063). */
  address: string;
  saved?: boolean;
  /** Her changes are not saved yet. */
  changed?: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onName: (text: string) => void;
  onStyle: (style: LookStyle) => void;
  onLogo: () => void;
  onLogoFrom: () => void;
  onSignature: (text: string) => void;
  onSave: () => void;
  /** After a save: back to what it was before. */
  onUndo?: () => void;
  /** Her address is missing: open the one-time question. */
  onAddress?: () => void;
}

const STYLES: readonly LookStyle[] = ['bold', 'soft', 'plain'];

/**
 * A signature's screen is named for how it signs ("The Lumen Notes team"), never for a long
 * address; a layout's, for its own name (SEND-16).
 */
const titleOf = (p: LookItemViewProps): string =>
  p.kind === 'signature' && p.name.includes('@')
    ? p.signature.split('\n')[0]?.trim() || p.name
    : p.name;

/** What stands in the way, or what just happened: each one calm line, never a tinted box. */
function Lines({ p }: { p: LookItemViewProps }) {
  const t = useT();
  return (
    <>
      {p.address === '' && p.onAddress ? (
        <StateLine
          tone="low"
          title={t('app.look.noAddress.title')}
          body={t('app.look.noAddress.body')}
          action={{ label: t('app.look.noAddress.fix'), onPress: p.onAddress }}
        />
      ) : null}
      {p.saved ? (
        <StateLine
          tone="done"
          title={t('app.look.saved')}
          body={t('app.look.saved.body')}
          action={
            p.onUndo
              ? {
                  label: t(
                    p.kind === 'layout' ? 'app.look.undo.layout' : 'app.look.undo.signature',
                  ),
                  onPress: p.onUndo,
                }
              : undefined
          }
        />
      ) : null}
    </>
  );
}

/** A layout's own settings: its name, its frame, and its logo, each said in one line. */
function LayoutFields({ p }: { p: LookItemViewProps }) {
  const t = useT();
  const file = p.logoFrom === 'file' ? (p.logoFile ?? '') : null;
  return (
    <>
      <TextField label={t('app.look.name')} value={p.name} onChange={p.onName} />
      <Text variant="label">{t('app.look.style')}</Text>
      <ChoiceChips
        label={t('app.look.style')}
        options={STYLES.map((s) => ({
          id: s,
          label: t(`app.look.style.${s}`),
          sub: t(`app.look.style.${s}.help`),
        }))}
        selected={p.style}
        onSelect={(id) => p.onStyle(id as LookStyle)}
      />
      <Text variant="body-sm" color="text-muted">
        {t('app.look.colors')}
      </Text>
      <SettingRow
        icon="image"
        label={t('app.look.logo')}
        help={file ? t('app.look.logoFile', { file }) : t('app.look.logoFrom')}
      >
        <Switch on={p.logo} label={t('app.look.logo')} onChange={p.onLogo} />
      </SettingRow>
      <View style={styles.start}>
        <Button size="sm" variant="ghost" onPress={p.onLogoFrom}>
          {t(p.logoFrom === 'site' ? 'app.look.logoChange' : 'app.look.logoSite')}
        </Button>
      </View>
    </>
  );
}

/**
 * One layout or signature (C-088, `/more/look/[id]`): the email as it arrives leads, with the
 * footer every email carries, then what she changes, each explanation one caption (SEND-16).
 * Saving says in one caption which addresses it changes, and after it she can go back.
 */
export function LookItemView(p: LookItemViewProps) {
  const t = useT();
  const layout = p.kind === 'layout';
  const file = p.logoFrom === 'file' ? (p.logoFile ?? '') : null;
  return (
    <PageFrame
      title={titleOf(p)}
      intro={layout ? p.usedBy : p.name.includes('@') ? p.name : p.usedBy}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={
        <Button size="lg" disabled={p.offline || !p.changed} onPress={p.onSave}>
          {t('app.look.save')}
        </Button>
      }
    >
      <Lines p={p} />
      <EmailPreview
        name={p.brand}
        style={p.style}
        logo={p.logo}
        logoLabel={file ?? undefined}
        body={t('app.look.sampleBody')}
        signature={p.signature}
        address={p.address || t('app.look.addressMissing')}
        unsubscribe={t('app.look.unsubscribe')}
        host={t('app.look.host')}
      />
      <Text variant="body-sm" color="text-muted">
        {t('app.look.footerHelp')}
      </Text>
      {layout ? (
        <LayoutFields p={p} />
      ) : (
        <TextField
          label={t('app.look.signature')}
          value={p.signature}
          onChange={p.onSignature}
          multiline
          rows={3}
        />
      )}
      <Text variant="body-sm" color="text-muted">
        {p.saveNote}
      </Text>
    </PageFrame>
  );
}

const styles = StyleSheet.create({
  /** A ghost's word on the column's start edge. */
  start: { flexDirection: 'row' },
});
