import { useLocale, useT } from '@buffcore/i18n/react';
import { Button, focusRing, Icon, Text } from '@buffcore/ui';
import { Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { CopyWell, ForwardStep } from './ForwardStep.tsx';
import type { SplitProps } from './SplitDelivery.tsx';
import {
  freeBodyKeyOf,
  freeStepOf,
  routeText,
  ruleStepOf,
  STEPS,
  type StepKey,
  testStepOf,
} from './split-steps.ts';
import { comingOf, useListWords } from './split-words.ts';

interface PressState {
  pressed: boolean;
  hovered?: boolean;
  focused?: boolean;
}

/**
 * A step that isn't open: a check when she has passed it, else its number; its title; and a
 * chevron that says it opens. Freeing up waits for the test mail: until then it says so, and
 * doesn't open.
 */
function Closed(p: {
  n: number;
  title: string;
  passed: boolean;
  locked: boolean;
  onPress: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <Pressable
      role="button"
      aria-disabled={p.locked}
      disabled={p.locked}
      accessibilityLabel={t(p.locked ? 'app.split.after' : 'app.split.open', {
        n: p.n,
        title: p.title,
      })}
      onPress={p.onPress}
      style={(s: PressState) => [
        styles.closed(!p.locked && s.pressed, !p.locked && Boolean(s.hovered)),
        styles.focus(s.focused),
      ]}
    >
      <View style={styles.number(p.passed)}>
        {p.passed ? (
          <Icon name="check" size="sm" color="success-ink" />
        ) : (
          <Text variant="caption" weight="bold" color="text-muted">
            {new Intl.NumberFormat(locale).format(p.n)}
          </Text>
        )}
      </View>
      <View style={styles.grow}>
        <Text color={p.locked ? 'text-muted' : 'text-body'}>{p.title}</Text>
      </View>
      {p.locked ? (
        <Text variant="caption" color="text-muted">
          {t('app.split.afterTest')}
        </Text>
      ) : (
        <Icon name="chevron-down" size="sm" color="text-subtle" />
      )}
    </Pressable>
  );
}

/**
 * The provider's steps, one open at a time (C-117), route first and freeing up last: the open one
 * says where to go in the admin and what to do, with the one thing to paste and its Copy, and the
 * fix when the test mail didn't arrive. The page's primary moves her on; while sending isn't ready,
 * Next step sits in the step, and the test mail waits.
 */
export function SplitSteps(
  p: SplitProps & { sendHere?: boolean; offline?: boolean; onCopy?: (text: string) => void },
) {
  const t = useT();
  const list = useListWords();
  const coming = comingOf(p.addresses);
  const vars = {
    provider: p.provider,
    domain: p.domain,
    count: coming.length,
    coming: list(coming),
    rule: ruleStepOf(p.family),
  };
  const keys = STEPS[p.family];
  const test = testStepOf(p.family);
  const free = freeStepOf(p.family);
  const tested = p.state !== 'steps';
  const word = (k: StepKey, part: '' | '.body') => {
    if (k !== 'free') return t(`app.split.${p.family}.${k}${part}`, vars);
    return t(part ? freeBodyKeyOf(p.family) : 'app.split.free', vars);
  };
  const route = routeText(p.family, coming, p.test);
  return (
    <View style={styles.all}>
      {keys.map((k, i) =>
        i === p.open ? (
          <ForwardStep key={k} n={i + 1} title={word(k, '')} body={word(k, '.body')}>
            {k === 'host' ? (
              <CopyWell text={p.host} label={t('app.split.copyHost')} small onCopy={p.onCopy} />
            ) : null}
            {k === 'route' ? (
              <CopyWell
                text={route}
                label={t(p.family === 'zoho' ? 'app.split.copyList' : 'app.split.copyPattern')}
                small
                onCopy={p.onCopy}
              />
            ) : null}
            {p.state === 'failed' && p.why ? (
              <Text variant="body-sm" weight="semibold" color="text-body">
                {t(`app.split.fix.${p.family}.${p.why}`, vars)}
              </Text>
            ) : null}
            {p.state === 'steps' && i === test ? (
              <Text variant="body-sm" color="text-muted">
                {t(p.sendHere ? 'app.split.held' : 'app.split.then')}
              </Text>
            ) : null}
            {p.sendHere && p.state === 'steps' && i < test ? (
              <View style={styles.start}>
                <Button variant="secondary" disabled={p.offline} onPress={() => p.onStep(i + 1)}>
                  {t('app.split.next')}
                </Button>
              </View>
            ) : null}
          </ForwardStep>
        ) : (
          <Closed
            key={k}
            n={i + 1}
            title={word(k, '')}
            passed={tested ? i <= test : i < (p.open ?? 0)}
            locked={i === free && p.state !== 'free'}
            onPress={() => p.onStep(i)}
          />
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  all: { gap: theme.space['space-1'] },
  closed: (pressed: boolean, hovered: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.space['space-2'],
    minHeight: theme.size.target,
    borderRadius: theme.radius['radius-control'],
    backgroundColor: pressed
      ? theme.color['surface-pressed']
      : hovered
        ? theme.color['surface-hover']
        : 'transparent',
  }),
  focus: (focused?: boolean) => focusRing(theme, focused),
  /** The number as ForwardStep draws it, so an open and a closed step line up; a passed one is a check. */
  number: (passed: boolean) => ({
    width: theme.size['icon-md'],
    height: theme.size['icon-md'],
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: theme.radius['radius-pill'],
    borderWidth: passed ? 0 : theme.border['border-width-hairline'],
    borderColor: theme.color['border-default'],
    backgroundColor: passed ? 'transparent' : theme.color['surface-sunken'],
  }),
  grow: { flex: 1, minWidth: 0 },
  start: { alignItems: 'flex-start' },
}));
