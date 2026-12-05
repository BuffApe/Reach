import { useLocale, useT } from '@buffcore/i18n/react';
import { Icon, SettingRow, Switch, Text, TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ChoiceChips, ChoiceRows } from '../../../../design/components/ChoiceRows.tsx';
import {
  clockWords,
  lengthWords,
  mostOf,
  WAIT_HOURS,
  WAIT_KINDS,
  WAIT_UNITS,
  type WaitKind,
  type WaitTiming,
  type WaitUnit,
  waitProblem,
} from './flow-timing.ts';

/** A wait step's own settings in its sheet (C-138): which kind of wait, and what that kind needs. */
export interface FlowWaitSetting {
  /**
   * The wait as she is setting it. One that can't be kept (empty, or past a year) shows here with
   * what is wrong, while the recipe keeps the last one that fit.
   */
  timing: WaitTiming;
  /** Her product's last events, newest first: what "until they do something" can wait for. */
  events: readonly string[];
  /** The business's time zone by name ("Eastern Time"): their time falls back to it last. */
  zone: string;
  /** Each change is kept as it is made, so the sheet's foot says Done. */
  onChange: (patch: Partial<WaitTiming>) => void;
}

/** A label over a group in the sheet, as the step's other settings have. */
const Label = ({ children }: { children: string }) => (
  <Text variant="label" weight="semibold" color="text-strong">
    {children}
  </Text>
);

/**
 * A number, then its units on a line of their own, so none of them wraps beside the number: the
 * number on the phone's number pad, the units as chips. Empty or longer than a year, one line under
 * them says so and what fits, and the sheet's Done waits until it does.
 */
function Length({ label, w }: { label: string; w: FlowWaitSetting }) {
  const t = useT();
  const { amount, unit } = w.timing;
  const why = waitProblem(w.timing);
  const problem =
    why === 'empty'
      ? t('app.flows.wait.empty')
      : why === 'tooLong'
        ? t('app.flows.wait.tooLong', { most: lengthWords(t, mostOf(unit), unit) })
        : undefined;
  return (
    <View style={styles.group}>
      <Label>{label}</Label>
      <View style={styles.amount}>
        <TextField
          label={label}
          variant="quiet"
          type="code"
          value={amount > 0 ? String(amount) : ''}
          onChange={(text) => w.onChange({ amount: Number(text.replace(/\D/g, '')) || 0 })}
        />
      </View>
      <ChoiceChips
        label={t('app.flows.wait.unit')}
        options={WAIT_UNITS.map((u) => ({ id: u, label: t(`app.flows.wait.unit.${u}`) }))}
        selected={unit}
        onSelect={(id) => w.onChange({ unit: id as WaitUnit })}
      />
      {problem ? (
        <View style={styles.problem}>
          <Icon name="circle-alert" size="sm" color="error-ink" />
          <View style={styles.grow}>
            <Text variant="body-sm" color="error-ink">
              {problem}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

/** Until a time, their time: the hour on their own clock, weekdays only, and whose clock it is. */
function AtTime({ w }: { w: FlowWaitSetting }) {
  const t = useT();
  const { locale } = useLocale();
  const { at, weekdays } = w.timing;
  const hours = WAIT_HOURS.includes(at) ? WAIT_HOURS : [...WAIT_HOURS, at].sort();
  return (
    <View style={styles.group}>
      <Label>{t('app.flows.wait.at')}</Label>
      <ChoiceRows
        label={t('app.flows.wait.at')}
        columns={2}
        options={hours.map((h) => ({ id: h, label: clockWords(locale, h) }))}
        selected={at}
        onSelect={(id) => w.onChange({ at: id })}
      />
      <SettingRow label={t('app.flows.wait.weekdays')} help={t('app.flows.wait.weekdays.help')}>
        <Switch
          on={weekdays}
          label={t('app.flows.wait.weekdays')}
          onChange={(on) => w.onChange({ weekdays: on })}
        />
      </SettingRow>
      <Text variant="body-sm" color="text-muted">
        {t('app.flows.wait.zone', { zone: w.zone })}
      </Text>
    </View>
  );
}

/** Until they do something: one of her product's events, and how long before it gives up. */
function ForEvent({ w }: { w: FlowWaitSetting }) {
  const t = useT();
  return (
    <>
      <View style={styles.group}>
        <Label>{t('app.flows.wait.event')}</Label>
        {w.events.length > 0 ? (
          <ChoiceChips
            label={t('app.flows.wait.event')}
            options={w.events.map((e) => ({ id: e, label: e }))}
            selected={w.timing.event}
            onSelect={(id) => w.onChange({ event: id })}
          />
        ) : null}
        <Text variant="body-sm" color="text-muted">
          {t(w.events.length > 0 ? 'app.flows.wait.event.help' : 'app.flows.wait.noEvents')}
        </Text>
      </View>
      <Length label={t('app.flows.wait.giveUp')} w={w} />
      <Text variant="body-sm" color="text-muted">
        {t('app.flows.wait.giveUp.help')}
      </Text>
    </>
  );
}

/**
 * A wait step's sheet (C-138): three kinds as rows to pick from (a while, until a time on their
 * own clock, until they do something), with no label over them, since the sentence heading the
 * sheet says it; then what the chosen kind needs. Numbers take the number pad; a wait past a year
 * says so, as the engine keeps none longer.
 */
export function FlowWait({ w }: { w: FlowWaitSetting }) {
  const t = useT();
  return (
    <>
      <ChoiceRows
        label={t('app.flows.wait.kind')}
        options={WAIT_KINDS.map((k) => ({
          id: k,
          label: t(`app.flows.wait.kind.${k}`),
          sub: t(`app.flows.wait.kind.${k}.sub`),
        }))}
        selected={w.timing.kind}
        onSelect={(id) => w.onChange({ kind: id as WaitKind })}
      />
      {w.timing.kind === 'while' ? <Length label={t('app.flows.wait.howLong')} w={w} /> : null}
      {w.timing.kind === 'time' ? <AtTime w={w} /> : null}
      {w.timing.kind === 'event' ? <ForEvent w={w} /> : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  group: { gap: theme.space['space-2'] },
  /** The number, as wide as a year's minutes need; its units on the line under it. */
  amount: { width: theme.space['space-20'] },
  grow: { flex: 1, minWidth: 0 },
  problem: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
}));
