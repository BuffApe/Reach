import { useLocale, useT } from '@buffcore/i18n/react';
import { Button, SettingRow, Text } from '@buffcore/ui';
import { useState } from 'react';
import { listOf } from './formats.ts';

/** Who a new recipe would reach today, by name, and what turning it on does for them and costs. */
export interface FlowMatches {
  /** "12 people match today", or "Nobody matches today". */
  text: string;
  /** "Anyone whose trial ends without paying". */
  who: string;
  /** Whether they get the first email when she turns it on, when, and what it costs. */
  body: string;
  names: readonly string[];
  /** "and 7 more", when not every name is shown: a tap shows `rest`. */
  more?: string;
  rest?: readonly string[];
}

/** A flow that is on and does the same job: turning both on would send everyone twice. */
export interface FlowDuplicate {
  name: string;
  /** She turned it off from here. */
  off: boolean;
  /** How many are in it, for what happens to them once it is off. */
  now: number;
}

/**
 * Who matches today: one row that opens the names in place, with what turning it on does and costs
 * said under it.
 */
export function Matches({ m }: { m: FlowMatches }) {
  const { locale } = useLocale();
  const [names, setNames] = useState(false);
  const [all, setAll] = useState(false);
  const shown = all ? [...m.names, ...(m.rest ?? [])] : m.names;
  return (
    <>
      <SettingRow
        first
        icon="users"
        label={m.text}
        help={m.who}
        onPress={m.names.length > 0 ? () => setNames(!names) : undefined}
      />
      {names ? <Text>{listOf(shown, locale)}</Text> : null}
      {names && m.more && !all ? (
        <Button variant="ghost" onPress={() => setAll(true)}>
          {m.more}
        </Button>
      ) : null}
      <Text variant="body-sm" color="text-muted">
        {m.body}
      </Text>
    </>
  );
}

/**
 * The running flow that does the same job: one row that opens what it means and a way to turn that
 * one off; once off, the row says so and what happens to the people in it.
 */
export function Duplicate({ d, onOff }: { d: FlowDuplicate; onOff?: () => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  if (d.off) {
    return (
      <SettingRow
        icon="circle-check"
        label={t('app.flows.duplicate.offTitle', { name: d.name })}
        help={t('app.flows.duplicate.offBody', { now: d.now })}
      />
    );
  }
  return (
    <>
      <SettingRow
        icon="triangle-alert"
        label={t('app.flows.duplicate.title', { name: d.name })}
        help={t('app.flows.duplicate.short')}
        onPress={() => setOpen(!open)}
      />
      {open ? (
        <>
          <Text color="text-muted">{t('app.flows.duplicate.body')}</Text>
          {onOff ? (
            <Button variant="secondary" onPress={onOff}>
              {t('app.flows.duplicate.action')}
            </Button>
          ) : null}
        </>
      ) : null}
    </>
  );
}
