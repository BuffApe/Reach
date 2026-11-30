import { useT } from '@buffcore/i18n/react';
import { DraftCard, type DraftCardProps, type DraftState } from './DraftCard.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** The first release's states; "sent" by itself waits for the dial's Alone, so it is labelled later. */
const STATES: readonly DraftState[] = [
  'drafting',
  'ready',
  'unsure',
  'edited',
  'used',
  'sent',
  'undone',
];

/**
 * Every state of the draft card, light and dark, as the app draws it: three tiers (the head, the
 * draft, "Use this draft" and "Edit first"), the app's words, and a draft that promises nothing.
 * A caption only where it says something of its own; the dial's cells (C-075) are labelled later.
 */
export function DraftCardShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.draft.${key}`);
  const base: DraftCardProps = {
    state: 'ready',
    draft: word('text'),
    confidenceLabel: word('high'),
    confidence: 'high',
    why: word('why'),
    primaryLabel: word('use'),
    onPrimary: noop,
    secondaryLabel: word('editFirst'),
    onSecondary: noop,
    onUndo: noop,
    onDismiss: noop,
    words: {
      title: word('title'),
      drafting: word('drafting'),
      unsure: word('unsure'),
      edited: word('edited'),
      used: word('used'),
      sent: word('sent'),
      undone: word('undone'),
      undo: word('undo'),
      dismiss: word('dismiss'),
    },
  };
  return (
    <Board title={word('name')}>
      <State wide caption={t('design.state.draft.computer')}>
        <DraftCard {...base} primaryKey={word('key')} aligned />
      </State>
      {STATES.map((state) => (
        <State key={state} caption={t(`design.state.draft.${state}`)}>
          <DraftCard
            {...base}
            state={state}
            secondaryLabel={state === 'unsure' ? word('write') : base.secondaryLabel}
          />
        </State>
      ))}
      <State caption={t('design.state.draft.answered')}>
        <DraftCard
          {...base}
          state="answered"
          secondaryLabel={word('putAway')}
          words={{ ...base.words, answered: word('answered') }}
        />
      </State>
      <State caption={t('design.state.draft.angry')}>
        <DraftCard {...base} note={word('angry')} />
      </State>
      <State caption={t('design.state.draft.medium')}>
        <DraftCard
          {...base}
          confidence="medium"
          confidenceLabel={word('medium')}
          style={word('style')}
        />
      </State>
      <State caption={t('design.state.draft.ask')}>
        <DraftCard {...base} primaryLabel={word('sendTo')} note={word('asks')} />
      </State>
    </Board>
  );
}
