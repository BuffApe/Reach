import { useT } from '@buffcore/i18n/react';
import { AppFrame, Button, Page, Text, TextField, TopBar } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { SignInWith } from '../../../../design/components/ChoiceNav.tsx';
import { Back } from '../../../../design/parts/Back.tsx';
import { ColumnActionBar } from './ColumnActionBar.tsx';
import { NetBanner } from './NetBanner.tsx';

const CODE_LENGTH = 6;

export interface GetStartedViewProps {
  /** `choose`: Google, Apple or an email code. `email`: type it. `code`: type what we sent. */
  step: 'choose' | 'email' | 'code';
  email: string;
  code: string;
  wrongCode?: boolean;
  /** A new code was just sent. */
  resent?: boolean;
  offline?: boolean;
  onProvider: (provider: 'google' | 'apple') => void;
  onChooseEmail: () => void;
  onEmail: (value: string) => void;
  onSendCode: () => void;
  onCode: (value: string) => void;
  onConfirm: () => void;
  /** "Send me a new code". */
  onResend: () => void;
  onBack: () => void;
}

/** The signed-out first screen: three ways in, then the email code (C-001, J1 step 1). */
export function GetStartedView(p: GetStartedViewProps) {
  const t = useT();
  const back = p.step === 'choose' ? undefined : <Back label={t('app.back')} onPress={p.onBack} />;
  const action =
    p.step === 'email' ? (
      <Button size="lg" disabled={p.offline} onPress={p.onSendCode}>
        {t('app.getStarted.sendCode')}
      </Button>
    ) : p.step === 'code' ? (
      <Button size="lg" disabled={p.offline} onPress={p.onConfirm}>
        {t('app.getStarted.confirm')}
      </Button>
    ) : undefined;
  return (
    <AppFrame
      topBar={<TopBar width="narrow" leading={back} title={t('app.name')} />}
      banner={<NetBanner offline={p.offline} />}
      actionBar={action ? <ColumnActionBar primary={action} fullWidth /> : undefined}
    >
      <Page width="narrow">
        <Text variant="heading-1">{t(`app.getStarted.${p.step}.title`)}</Text>
        <Text color="text-muted">{t(`app.getStarted.${p.step}.body`)}</Text>
        {p.step === 'choose' ? (
          // Two providers as full-width buttons (Apple's in ink), the email code as the quiet way.
          <View style={styles.ways}>
            <SignInWith
              providers={[
                { id: 'google', label: t('app.getStarted.google') },
                { id: 'apple', label: t('app.getStarted.apple') },
              ]}
              onSelect={p.onProvider}
            />
            <Button variant="ghost" size="lg" fullWidth onPress={p.onChooseEmail}>
              {t('app.getStarted.emailCode')}
            </Button>
            <Text variant="body-sm" color="text-muted">
              {t('app.getStarted.choose.price')}
            </Text>
          </View>
        ) : null}
        {p.step === 'email' ? (
          <TextField
            label={t('app.getStarted.emailLabel')}
            type="email"
            value={p.email}
            onChange={p.onEmail}
            onSubmit={p.onSendCode}
            autoFocus
          />
        ) : null}
        {p.step === 'code' ? (
          <>
            <TextField
              label={t('app.getStarted.codeLabel')}
              type="code"
              value={p.code}
              onChange={(value) => {
                p.onCode(value);
                // Six digits, typed or pasted: go on by itself, as the phone's own apps do.
                if (value.replace(/\D/g, '').length === CODE_LENGTH) p.onConfirm();
              }}
              onSubmit={p.onConfirm}
              help={t(p.resent ? 'app.getStarted.codeResent' : 'app.getStarted.codeHelp', {
                email: p.email,
              })}
              error={p.wrongCode ? t('app.getStarted.wrongCode') : undefined}
              autoFocus
            />
            <Button variant="ghost" size="lg" disabled={p.offline} onPress={p.onResend}>
              {t('app.getStarted.resend')}
            </Button>
          </>
        ) : null}
      </Page>
    </AppFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** The ways in sit together under the words, a step apart from them. */
  ways: { gap: theme.space['space-3'], marginTop: theme.space['space-2'] },
}));
