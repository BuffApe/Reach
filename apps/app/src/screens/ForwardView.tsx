import { useT } from '@buffcore/i18n/react';
import { Button, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ChoiceNav } from '../../../../design/components/ChoiceNav.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { ToastHost } from '../../../../design/components/Toast.tsx';
import { CopyWell, ForwardStep, StatusNote } from './ForwardStep.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';

/** Whose steps a provider follows: Google's, Microsoft's, or one we don't know. */
export type ForwardFamily = 'google' | 'microsoft' | 'other';

export interface ForwardViewProps {
  /** Gmail, Google Workspace, Outlook, Microsoft 365 or another provider, in its own words. */
  providers: readonly { id: string; label: string }[];
  /** The one she chose; left out, she picks one first. */
  provider?: {
    id: string;
    label: string;
    family: ForwardFamily;
    confirms: boolean;
    m365?: boolean;
  };
  /** The mailbox she forwards from, as she types it. */
  from: string;
  /** Where to forward to: her Reach address. */
  reach: string;
  /** The provider's confirmation code, once its email reached the Reach address. */
  code?: string;
  /** How her replies go out, from where her mailbox is (C-097): as her address, or from Reach's. */
  replies: string;
  test: 'none' | 'arrived' | 'missing';
  /** Kept as a line: it says it works, the steps fold away, and Done or Stop forwarding are left. */
  kept?: boolean;
  /** She copied the address or the code: say "Copied". */
  copied?: boolean;
  load?: Load;
  offline?: boolean;
  /** Back to Lines: this is a task, with Close. */
  onClose: () => void;
  onRetry?: () => void;
  /** A provider chosen, or `null` to choose again (the task's Back). */
  onProvider: (id: string | null) => void;
  onFrom: (value: string) => void;
  /** Open the provider's forwarding settings; left out for a provider we have no link for. */
  onSettings?: () => void;
  onCopy?: (text: string) => void;
  onTest: () => void;
  onKeep: () => void;
}

/**
 * Keep using Gmail or Outlook (C-099): pick where the mail is, then three plain steps in one card
 * (open its forwarding settings, add the Reach address, confirm), a test email that shows it
 * works, and the line kept. No password is asked for or kept.
 */
export function ForwardView(p: ForwardViewProps) {
  const t = useT();
  const pv = p.provider;
  // Kept, or the test came back: the one thing left is Done (keeping it, when it isn't yet).
  const primary = !pv ? undefined : p.kept ? (
    <Button size="lg" onPress={p.onClose}>
      {t('app.forward.done')}
    </Button>
  ) : p.test === 'arrived' ? (
    <Button size="lg" disabled={p.offline} onPress={p.onKeep}>
      {t('app.forward.done')}
    </Button>
  ) : (
    <Button size="lg" disabled={p.offline || !MAILBOX.test(p.from.trim())} onPress={p.onTest}>
      {t(p.test === 'missing' ? 'app.forward.testAgain' : 'app.forward.test')}
    </Button>
  );
  return (
    <PageFrame
      title={t('app.forward.bar')}
      onClose={p.onClose}
      onBack={pv && !p.kept ? () => p.onProvider(null) : undefined}
      wide
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={primary}
      secondary={
        p.kept && p.onSettings ? (
          <Button variant="secondary" size="lg" iconEnd="external-link" onPress={p.onSettings}>
            {t('app.forward.stop')}
          </Button>
        ) : undefined
      }
      overlay={
        p.copied ? (
          <ToastHost
            toasts={[{ id: 'copied', message: t('app.domain.copied'), duration: 0 }]}
            onDismiss={() => {}}
            aboveTabs
          />
        ) : undefined
      }
    >
      <View style={styles.intro}>
        <Text variant="heading-3">{t('app.forward.title')}</Text>
        {p.kept ? null : <Text color="text-muted">{t('app.forward.why')}</Text>}
      </View>
      {pv && p.kept ? (
        <Kept {...p} provider={pv} />
      ) : pv ? (
        <Steps {...p} provider={pv} />
      ) : (
        <>
          <Text variant="body-lg" weight="semibold" color="text-strong">
            {t('app.forward.pick')}
          </Text>
          <ChoiceNav
            label={t('app.forward.pick')}
            options={p.providers}
            onSelect={(id) => p.onProvider(id)}
          />
        </>
      )}
    </PageFrame>
  );
}

/** What reads as an email address, as the test checks it before it goes. */
const MAILBOX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type WithProvider = ForwardViewProps & { provider: NonNullable<ForwardViewProps['provider']> };

/** Her mailbox, the three steps for its provider, how replies go, and the test's result. */
function Steps(p: WithProvider) {
  const t = useT();
  const f = p.provider.family;
  const name = p.provider.label;
  return (
    <>
      <Card>
        <TextField
          label={t(f === 'other' ? 'app.forward.fromOther' : 'app.forward.from', {
            provider: name,
          })}
          value={p.from}
          onChange={p.onFrom}
          placeholder={t('app.forward.fromPlaceholder')}
        />
        <ForwardStep n={1} title={t(`app.forward.s1.${f}`)} body={t(`app.forward.s1.${f}.body`)}>
          {p.onSettings ? (
            <View style={styles.start}>
              <Button variant="secondary" iconEnd="external-link" onPress={p.onSettings}>
                {t('app.forward.open')}
              </Button>
            </View>
          ) : null}
        </ForwardStep>
        <ForwardStep n={2} title={t('app.forward.s2')} body={t(`app.forward.s2.${f}.body`)}>
          <CopyWell text={p.reach} label={t('app.forward.copyAddress')} onCopy={p.onCopy} />
        </ForwardStep>
        <Confirm {...p} />
        {p.provider.m365 ? (
          <StatusNote tone="attention" title={t('app.forward.m365.title')}>
            {t('app.forward.m365.body')}
          </StatusNote>
        ) : null}
        <Result {...p} />
      </Card>
      {/* Only how replies go: one line after the card, naming only her own provider. */}
      <Text variant="body-sm" color="text-muted">
        {p.replies}
      </Text>
    </>
  );
}

/**
 * Kept: it works, said in one line, and the steps fold away. Stopping happens in her mailbox, so
 * the way to stop opens its settings; a provider we have no link for gets the words instead.
 */
function Kept(p: WithProvider) {
  const t = useT();
  return (
    <>
      <StateLine
        tone="done"
        title={t('app.forward.kept.title', { from: p.from.trim() })}
        body={t('app.forward.kept.body')}
      />
      {p.onSettings ? null : (
        <Text variant="body-sm" color="text-muted">
          {t('app.forward.stop.body', { provider: p.provider.label })}
        </Text>
      )}
    </>
  );
}

/** Step 3: Gmail's code once its email reached Reach (waiting until then), or just Save. */
function Confirm(p: WithProvider) {
  const t = useT();
  const f = p.provider.family;
  if (!p.provider.confirms)
    return (
      <ForwardStep n={3} title={t(`app.forward.s3.${f}`)} body={t(`app.forward.s3.${f}.body`)} />
    );
  return (
    <ForwardStep
      n={3}
      title={t('app.forward.s3.google')}
      body={t(p.code ? 'app.forward.s3.google.code' : 'app.forward.s3.google.body')}
    >
      {p.code ? (
        <CopyWell text={p.code} label={t('app.forward.copyCode')} onCopy={p.onCopy} />
      ) : (
        <StatusNote tone="waiting" title={t('app.forward.waiting')} />
      )}
    </ForwardStep>
  );
}

/** What the test email found: back in Reach, or not back yet and why. */
function Result(p: WithProvider) {
  const t = useT();
  if (p.test === 'arrived')
    return (
      <StatusNote tone="done" title={t('app.forward.arrived.title')}>
        {t('app.forward.arrived.body', { from: p.from.trim() })}
      </StatusNote>
    );
  if (p.test === 'missing')
    return (
      <StatusNote tone="waiting" title={t('app.forward.missing.title')}>
        {t(
          p.provider.confirms && !p.code ? 'app.forward.missing.code' : 'app.forward.missing.body',
        )}
      </StatusNote>
    );
  return null;
}

const styles = StyleSheet.create((theme) => ({
  intro: { gap: theme.space['space-1'] },
  start: { flexDirection: 'row' },
}));
