import { useT } from '@buffcore/i18n/react';
import {
  type ConsentCell,
  ConsentGrid,
  type ConsentRow,
  type ConsentState,
} from './ConsentGrid.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

const CHANNELS = ['email', 'text', 'push'] as const;
const TOPICS = ['newsletter', 'updates', 'offers'] as const;

/** Every state of the consent grid, light and dark: on a phone (cards) and on a computer (a grid). */
export function ConsentGridShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.consentGrid.${key}`);
  const channels = CHANNELS.map((id) => ({ id, label: word(id) }));
  /** Every topic and channel, each answered by `answer(topic, channel)`. */
  const make = (answer: (topic: string, channel: string) => ConsentState): ConsentRow[] =>
    TOPICS.map((topic) => ({
      topic,
      label: word(topic),
      cells: CHANNELS.map((channel): ConsentCell => {
        const state = answer(topic, channel);
        return {
          channel: word(channel),
          state,
          label: word(`state.${state}`),
          source: state === 'unknown' ? undefined : word('source'),
        };
      }),
    }));
  const common = { channels, askLabel: word('ask'), onAsk: noop };
  const mixed = (topic: string, channel: string): ConsentState =>
    channel === 'email' ? 'agreed' : topic === 'offers' ? 'notAgreed' : 'unknown';
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.consentGrid.agreed')}>
        <ConsentGrid {...common} rows={make(() => 'agreed')} />
      </State>
      <State caption={t('design.state.consentGrid.mixed')}>
        <ConsentGrid {...common} rows={make(mixed)} />
      </State>
      <State caption={t('design.state.consentGrid.unknown')}>
        <ConsentGrid {...common} rows={make(() => 'unknown')} />
      </State>
      <State caption={t('design.state.consentGrid.stop')}>
        <ConsentGrid {...common} rows={make((_, c) => (c === 'text' ? 'stopped' : 'agreed'))} />
      </State>
      <State caption={t('design.state.consentGrid.topic')}>
        <ConsentGrid
          {...common}
          rows={make((topic) => (topic === 'offers' ? 'notAgreed' : 'agreed'))}
        />
      </State>
      <State wide caption={t('design.state.consentGrid.wide')}>
        <ConsentGrid {...common} wide rows={make(mixed)} />
      </State>
    </Board>
  );
}
