import { useT } from '@buffcore/i18n/react';
import { Button, Icon, Text, TextField } from '@buffcore/ui';
import { createElement, type ReactNode } from 'react';
import { Platform, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Figure } from '../../../../design/components/Figure.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { Mark } from '../../../../design/parts/Mark.tsx';
import { JoinName, placeTitle } from './JoinName.tsx';
import type { WaitlistPageViewProps } from './WaitlistPageView.tsx';

/** The business's mark (its first letter on ink) and its name: the page is theirs. */
export function JoinHead({ business }: { business: string }) {
  return (
    <View style={styles.head}>
      <Mark name={business} size={32} />
      <Text variant="label" weight="bold" color="text-strong" numberOfLines={1}>
        {business}
      </Text>
    </View>
  );
}

/** What the first people in get: its own caption over it, so its words never start mid-sentence. */
function Reward({ p }: { p: WaitlistPageViewProps }) {
  const t = useT();
  return (
    <View style={styles.tight}>
      <Text variant="caption" color="text-muted">
        {t('app.wlpage.reward')}
      </Text>
      <Text weight="semibold" color="text-strong">
        {p.reward}
      </Text>
      <Text variant="body-sm" color="text-muted">
        {p.moves}
      </Text>
    </View>
  );
}

/** One field, its hint the shape of an address, with what is wrong said under it. */
function Email({ p, preview }: { p: WaitlistPageViewProps; preview?: boolean }) {
  const t = useT();
  return (
    <View style={styles.tight}>
      <View style={styles.field}>
        <TextField
          label={t('app.wlpage.email')}
          type="email"
          variant="quiet"
          placeholder={t('app.wlpage.placeholder')}
          value={p.email}
          onChange={p.onEmail}
          onSubmit={p.onJoin}
          disabled={p.offline || preview}
        />
      </View>
      {Platform.OS === 'web' && p.honeypot
        ? createElement('input', {
            name: 'company',
            'aria-label': t('app.wlpage.company'),
            'aria-hidden': true,
            tabIndex: -1,
            autoComplete: 'off',
            hidden: true,
            value: p.honeypot.value,
            onChange: (event: { currentTarget: { value: string } }) =>
              p.honeypot?.onChange(event.currentTarget.value),
          })
        : null}
      {p.error ? (
        <Text variant="body-sm" color="error-ink">
          {p.error}
        </Text>
      ) : null}
    </View>
  );
}

/** The form: the hero, the reward, one field and its button as one unit, then what they agree to. */
function Form({ p, inline, preview }: JoinBodyProps) {
  const t = useT();
  return (
    <>
      <View style={styles.hero}>
        <Text variant="heading-1">{p.product}</Text>
        <Text color="text-body">{p.pitch}</Text>
      </View>
      <Reward p={p} />
      {p.state === 'friend' ? (
        <View style={styles.line}>
          <Icon name="users" size="md" color="text-muted" />
          <View style={styles.grow}>
            <Text variant="body-sm" color="text-body">
              {t('app.wlpage.friend')}
            </Text>
          </View>
        </View>
      ) : null}
      {p.failed ? (
        <StateLine
          tone="error"
          title={t('app.wlpage.failed')}
          body={t('app.wlpage.failedBody')}
          action={{ label: t('app.wlpage.retry'), onPress: p.onRetry }}
        />
      ) : (
        <View style={styles.form}>
          <JoinName p={p} preview={preview} />
          <Email p={p} preview={preview} />
          {p.offline ? <StateLine tone="offline" title={t('app.wlpage.offline')} /> : null}
          {inline}
        </View>
      )}
      <Text variant="caption" color="text-muted">
        {t(p.welcomes ? 'app.wlpage.consentWelcome' : 'app.wlpage.consent', {
          business: p.business,
        })}
      </Text>
    </>
  );
}

/** Their place, how it moves, what they wait for, and the link that moves them up. */
function Place({ p, inline }: JoinBodyProps) {
  const t = useT();
  return (
    <>
      <View style={styles.tight}>
        <Text variant="caption" color="text-muted">
          {p.product}
        </Text>
        <Text variant="heading-1">{placeTitle(t, p.firstName)}</Text>
      </View>
      {p.place ? (
        <View style={styles.tight}>
          <Text variant="caption" color="text-muted">
            {t('app.wlpage.yourPlace')}
          </Text>
          <Text variant="display" weight="bold" color="text-strong" tabular>
            {p.place}
          </Text>
          {p.placeLine ? <Text color="text-body">{p.placeLine}</Text> : null}
        </View>
      ) : null}
      <Reward p={p} />
      {p.link ? (
        <View style={styles.form}>
          <View style={styles.well}>
            <Text variant="caption" color={p.copied ? 'success-ink' : 'text-muted'}>
              {t(p.copied ? 'app.wlpage.copied' : 'app.wlpage.link')}
            </Text>
            <Figure size="sm" tone="strong" oneLine>
              {p.link}
            </Figure>
          </View>
          {inline}
        </View>
      ) : null}
    </>
  );
}

/** A state that only says where things stand: check your email, already on, full, closed, left. */
function Said({ p }: JoinBodyProps) {
  const t = useT();
  const key = `app.wlpage.${p.state}`;
  const hint =
    p.state === 'sent' && p.queuedWording
      ? t(p.resent ? 'app.wlpage.check.resent' : 'app.wlpage.check.body', { email: p.email })
      : p.state === 'sent' && p.resent
        ? t('app.wlpage.resent', { email: p.email })
        : t(`${key}.body`, { email: p.email, business: p.business });
  return (
    <>
      <View style={styles.tight}>
        <Text variant="caption" color="text-muted">
          {p.product}
        </Text>
        <Text variant="heading-1">{t(`${key}.title`)}</Text>
      </View>
      <Text color="text-body">{hint}</Text>
      {p.state === 'sent' ? (
        <View style={styles.actions}>
          {p.resent || !p.onResend ? null : (
            <Button
              variant="secondary"
              size="md"
              disabled={p.offline || p.busy}
              onPress={p.onResend}
            >
              {t('app.wlpage.resend')}
            </Button>
          )}
          <Button variant="ghost" size="md" onPress={() => p.onAgain?.()}>
            {t('app.wlpage.again')}
          </Button>
        </View>
      ) : null}
      {p.operationError ? <Text color="error-ink">{p.operationError}</Text> : null}
      {p.offline ? <StateLine tone="offline" title={t('app.wlpage.offline')} /> : null}
      {p.onDecision ? (
        <Button size="lg" fullWidth disabled={p.offline || p.busy} onPress={p.onDecision}>
          {t(`${key}.action`)}
        </Button>
      ) : null}
      {p.state === 'already' && p.onPlace ? (
        <Button size="lg" fullWidth onPress={p.onPlace}>
          {t('app.wlpage.already.place')}
        </Button>
      ) : null}
      {p.state === 'left' ? (
        <View style={styles.actions}>
          <Button variant="secondary" size="md" onPress={() => p.onAgain?.()}>
            {t('app.wlpage.joinAgain')}
          </Button>
        </View>
      ) : null}
    </>
  );
}

export interface JoinBodyProps {
  p: WaitlistPageViewProps;
  /** The page's one button, under the field, where it isn't in a phone's action bar. */
  inline?: ReactNode;
  /** Drawn for the founder to see, as her people will: nothing can be typed or sent. */
  preview?: boolean;
}

/**
 * What the waitlist page's one card holds (C-035): the business's mark and name, then the form
 * (the hero, the reward, one field and its button), their place and link once confirmed, or one
 * state's title and words. The state's title is the card's one heading; the product shrinks to a
 * caption over it.
 */
export function JoinBody(b: JoinBodyProps) {
  const { p } = b;
  // The founder's preview is always the form, as someone opening her link first sees it.
  const joining = b.preview || p.state === 'open' || p.state === 'friend';
  return (
    <>
      <JoinHead business={p.business} />
      {joining || p.failed ? (
        <Form {...b} />
      ) : p.state === 'confirmed' ? (
        <Place {...b} />
      ) : (
        <Said {...b} />
      )}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  head: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
  hero: { gap: theme.space['space-2'] },
  tight: { gap: theme.space['space-1'] },
  form: { gap: theme.space['space-3'] },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: theme.space['space-2'] },
  /**
   * The field's edge, as search's box on a computer: no label over it; the label is read aloud. The
   * quiet field keeps its own inset, so the box adds none.
   */
  field: {
    justifyContent: 'center',
    minHeight: theme.size['control-lg'],
    overflow: 'hidden',
    borderRadius: theme.radius['radius-control'],
    borderWidth: theme.border['border-width-hairline'],
    borderColor: theme.color['border-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
  well: {
    gap: theme.space['space-1'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-control'],
    backgroundColor: theme.color['surface-sunken'],
  },
}));
