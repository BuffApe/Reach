import { useT } from '@buffcore/i18n/react';
import { Pane } from './DeskKit.showcase.tsx';
import {
  AiRecordRow,
  type AiRecordRowProps,
  Dial,
  type DialOption,
  type DialProps,
  type DialSetting,
} from './Dial.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

const SETTINGS: readonly DialSetting[] = ['off', 'suggest', 'ask', 'alone'];

/** Every setting of the dial, Alone later, its locked state and offer, and the AI's record rows. */
export function DialShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.dial.${key}`);
  const options: DialOption[] = SETTINGS.map((id) => ({
    id,
    label: word(id),
    help: word(`${id}.help`),
  }));
  const later = options.map((o) =>
    o.id === 'alone' ? { ...o, blocked: 'later' as const, blockedLabel: word('later') } : o,
  );
  const locked = options.map((o) =>
    o.id === 'ask' || o.id === 'alone'
      ? { ...o, blocked: 'locked' as const, blockedLabel: word('lockedWord') }
      : o,
  );
  const base: DialProps = {
    label: word('label'),
    options,
    value: 'suggest',
    onChange: noop,
    hintLabel: word('hintLabel'),
    hint: word('hint'),
  };
  const rows: AiRecordRowProps[] = [
    {
      name: word('dana'),
      what: word('didSent'),
      used: word('used'),
      cost: word('cost'),
      time: word('time1'),
      status: 'done',
      icon: 'check',
      statusLabel: word('statusSent'),
      onPress: noop,
    },
    {
      name: word('ledgerly'),
      what: word('didFiled'),
      used: word('usedFiled'),
      cost: word('costSort'),
      time: word('time2'),
      status: 'done',
      icon: 'inbox',
      statusLabel: word('statusFiled'),
      undoLabel: word('undo'),
      onUndo: noop,
      divider: true,
    },
    {
      name: word('rosa'),
      what: word('didHeld'),
      used: word('usedHeld'),
      cost: word('costSort'),
      time: word('time3'),
      status: 'waits',
      icon: 'circle-help',
      statusLabel: word('statusHeld'),
      divider: true,
    },
  ];
  return (
    <Board title={word('name')}>
      {SETTINGS.map((value) => (
        <State key={value} caption={t(`design.state.dial.${value}`)}>
          <Dial {...base} value={value} />
        </State>
      ))}
      <State caption={t('design.state.dial.phone')} wide>
        <Pane width={358}>
          <Dial {...base} value="ask" />
        </Pane>
      </State>
      <State caption={t('design.state.dial.later')}>
        <Dial {...base} options={later} />
      </State>
      <State caption={t('design.state.dial.locked')}>
        <Dial {...base} options={locked} lockedNote={word('locked')} label={word('lockedLabel')} />
      </State>
      <State caption={t('design.state.dial.offer')}>
        <Dial {...base} offer={word('offer')} offerAction={word('turnUp')} onOffer={noop} />
      </State>
      <State caption={t('design.state.dial.record')} wide>
        {rows.map((r) => (
          <AiRecordRow key={r.name} {...r} />
        ))}
      </State>
    </Board>
  );
}
