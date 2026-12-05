import type { T } from '@buffcore/i18n';
import { useT } from '@buffcore/i18n/react';
import { Button, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceChips } from '../../../../design/components/ChoiceRows.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import type { HeldWord } from '../../../../design/recipe/Words.tsx';
import { EmailPreview } from './EmailPreview.tsx';
import { FlowFold } from './FlowFold.tsx';
import { Head } from './PlaybookFold.tsx';
import { Variables, Versions, WordsField } from './TemplateParts.tsx';
import { LastSent, NoCall, ProductSend } from './TemplateSend.tsx';
import { AddVariable, VariableFallbacks } from './TemplateVars.tsx';
import type { TemplateVariable, TemplateViewProps } from './TemplateView.tsx';

/**
 * The words as the preview shows them: each variable that has a value holds it as its chip, and one
 * with none keeps its name, so a gap is seen, never hidden.
 */
export const sampled = (text: string, variables: readonly TemplateVariable[]): string =>
  text.replace(/\{([^}]+)\}/g, (whole, name: string) => {
    const v = variables.find((one) => one.name === name);
    return v && v.state === 'filled' && v.value ? `{${v.value}}` : whole;
  });

/** The variables with no value, by name: the preview draws each as the Variables card's chip. */
const heldOf = (variables: readonly TemplateVariable[], t: T): Record<string, HeldWord> =>
  Object.fromEntries(
    variables.flatMap((v) =>
      v.state === 'filled'
        ? []
        : [
            [
              v.name,
              {
                state: v.state,
                label: t(v.state === 'empty' ? 'app.tpl.variableEmpty' : 'app.tpl.variableUnknown'),
              },
            ],
          ],
    ),
  );

/** How this email works, behind one fold row: who gets it, her product, cost, line, flows, footer. */
function How({ p }: { p: TemplateViewProps }) {
  const t = useT();
  const f = p.facts;
  return (
    <FlowFold
      label={t('app.tpl.how')}
      facts={[
        ...(f ? [{ id: 'who', label: t('app.tpl.who.label'), value: f.who }] : []),
        ...(f?.connected ? [{ id: 'link', label: t('app.tpl.link.label'), value: f.link }] : []),
        ...(f ? [{ id: 'cost', label: t('app.tpl.cost.label'), value: f.cost }] : []),
        {
          id: 'from',
          label: t('app.tpl.from'),
          value: p.line,
          help: p.lines && p.onLine ? undefined : t('app.tpl.line.flow'),
        },
        { id: 'used', label: t('app.tpl.usedBy.label'), value: p.usedBy },
        { id: 'footer', label: t('app.look.footer'), value: t('app.look.footerHelp') },
      ]}
    />
  );
}

/** What she just did, and what holds a send: each one calm line. */
function Lines({ p }: { p: TemplateViewProps }) {
  const t = useT();
  return (
    <>
      {p.saved ? (
        <StateLine
          tone="done"
          title={t('app.tpl.saved.title', { n: p.saved.n })}
          body={t('app.tpl.saved.body')}
          action={
            p.saved.back
              ? {
                  label: t('app.tpl.saved.undo', { n: p.saved.back }),
                  onPress: () => p.onUse(p.saved?.back ?? 0),
                }
              : undefined
          }
        />
      ) : null}
      {p.tested ? (
        <StateLine
          tone="done"
          title={t('app.tpl.tested.title')}
          body={t('app.tpl.tested.body', { email: p.me })}
        />
      ) : null}
    </>
  );
}

/** Her words as the composer's open shape: a name she can change, the subject, the body, a fallback. */
function Editor({ p }: { p: TemplateViewProps }) {
  const t = useT();
  return (
    <Card>
      <View style={styles.editor}>
        {p.onName ? (
          <TextField
            label=""
            value={p.name}
            onChange={p.onName}
            placeholder={t('app.tpl.name')}
            variant="quiet"
          />
        ) : null}
        <View style={styles.subject}>
          <WordsField
            label={t('app.tpl.subject')}
            hint={t('app.tpl.subject')}
            value={p.subject}
            onChange={p.onSubject}
          />
        </View>
        <WordsField
          label={t('app.tpl.body')}
          hint={t('app.tpl.bodyHint')}
          value={p.body}
          onChange={p.onBody}
          multiline
          open={p.writing}
        />
        <AddVariable p={p} />
        {p.onFallback && !p.onVariableFallback ? (
          <TextField
            label=""
            value={p.fallback ?? ''}
            onChange={p.onFallback}
            placeholder={t('app.tpl.fallback')}
            help={t('app.tpl.fallbackHelp')}
            variant="quiet"
          />
        ) : null}
      </View>
    </Card>
  );
}

/**
 * A test to herself, which is free; not saved yet, there is nothing to test, so it waits (Save's
 * caption says to save it first, C-135). A template her product can't send says why under it.
 */
function Test({ p }: { p: TemplateViewProps }) {
  const t = useT();
  return (
    <View style={styles.test}>
      <Button
        variant="secondary"
        disabled={p.offline || p.versions.length === 0}
        onPress={p.onTest}
      >
        {t('app.tpl.test')}
      </Button>
      <Text variant="body-sm" color="text-muted">
        {t('app.tpl.testFree')}
      </Text>
      <NoCall send={p.send} />
    </View>
  );
}

/** What a template of her own is for, and the line it goes from while no flow decides it. */
function Picks({ p, desk }: { p: TemplateViewProps; desk: boolean }) {
  const t = useT();
  return (
    <>
      {p.purposes && p.onPurpose ? (
        <>
          <Head desk={desk}>{t('app.tpl.purpose.label')}</Head>
          <ChoiceChips
            label={t('app.tpl.purpose.label')}
            options={p.purposes}
            selected={p.purpose ?? ''}
            onSelect={p.onPurpose}
          />
        </>
      ) : null}
      {p.lines && p.onLine ? (
        <>
          <Head desk={desk}>{t('app.tpl.from')}</Head>
          <ChoiceChips
            label={t('app.tpl.from')}
            options={p.lines}
            selected={p.line}
            onSelect={p.onLine}
          />
        </>
      ) : null}
    </>
  );
}

/** What holds a send, and her product not being connected: each one calm line under her words. */
function Holds({ p }: { p: TemplateViewProps }) {
  const t = useT();
  const held = p.variables.find((v) => v.state !== 'filled');
  return (
    <>
      {held ? (
        <StateLine
          tone={held.state === 'unknown' ? 'error' : 'held'}
          icon={held.state === 'unknown' ? undefined : 'clock'}
          title={
            held.state === 'unknown'
              ? t('app.tpl.held.title')
              : (p.heldTitle ?? t('app.tpl.held.title'))
          }
          body={
            held.state === 'unknown' ? t('app.tpl.held.unknown', { name: held.name }) : p.heldText
          }
        />
      ) : null}
      {p.facts && !p.facts.connected ? (
        <StateLine tone="low" title={t('app.tpl.link.offTitle')} body={p.facts.link} />
      ) : null}
    </>
  );
}

/**
 * One template's content (C-069, SEND-15): the email as it arrives leads, with each value its chip
 * (and, with C-135, whose event its values came from); then her words as the composer's open
 * shape, read as words with no labels and no braces, and what holds a send said once under them;
 * the variables (each with its own fallback, C-135), a test to herself, sending it from her
 * product and how many it sent from where (C-137), how the email works behind one fold, the
 * versions, and what saving does in one caption. In a desk pane its section heads are labels.
 */
export function TemplateBody({ p, desk = false }: { p: TemplateViewProps; desk?: boolean }) {
  const t = useT();
  return (
    <>
      {/* Who gets it and when, one muted line under its name (the phone's frame says it there). */}
      {desk && p.facts ? (
        <Text variant="body-sm" color="text-muted">
          {p.facts.who}
        </Text>
      ) : null}
      <Lines p={p} />
      <EmailPreview
        {...p.email}
        from={p.line}
        subject={p.previewSubject}
        body={sampled(p.body, p.variables)}
        held={heldOf(p.variables, t)}
      />
      {p.previewFrom ? (
        <Text variant="body-sm" color="text-muted">
          {p.previewFrom}
        </Text>
      ) : null}
      <Editor p={p} />
      <Holds p={p} />
      <Picks p={p} desk={desk} />
      {p.variables.length === 0 ? null : p.onVariableFallback ? (
        <VariableFallbacks p={p} />
      ) : (
        <Variables variables={p.variables} />
      )}
      <Test p={p} />
      <ProductSend p={p} />
      <LastSent card={p.lastSent} desk={desk} />
      <How p={p} />
      {p.versions.length > 0 ? <Versions versions={p.versions} onUse={p.onUse} /> : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  editor: { gap: theme.space['space-2'] },
  /** The subject is one of the composer's lines: a hairline under it. */
  subject: {
    paddingBottom: theme.space['space-2'],
    borderBottomWidth: theme.border['border-width-hairline'],
    borderBottomColor: theme.color['border-hairline'],
  },
  test: { alignItems: 'flex-start', gap: theme.space['space-2'] },
}));
