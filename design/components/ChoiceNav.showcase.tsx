import { useT } from '@buffcore/i18n/react';
import { ChoiceNav, SignInWith, type WayIn } from './ChoiceNav.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** The ways in: rows in one card (one and two lines), and the sign-in providers. */
export function ChoiceNavShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.choice.${key}`);
  const ways: WayIn[] = [
    { id: 'sheet', label: word('sheet'), sub: word('sheetSub'), icon: 'file-text' },
    { id: 'stripe', label: word('stripe'), sub: word('stripeSub'), icon: 'credit-card' },
  ];
  const mailboxes: WayIn[] = [
    { id: 'gmail', label: t('app.forward.provider.gmail'), icon: 'mail' },
    { id: 'outlook', label: t('app.forward.provider.outlook'), icon: 'mail' },
  ];
  return (
    <Board title={t('design.choiceNav.name')}>
      <State caption={t('design.state.choiceNav.ways')}>
        <ChoiceNav label={word('ways')} options={ways} onSelect={noop} />
      </State>
      <State caption={t('design.state.choiceNav.short')}>
        <ChoiceNav label={t('app.forward.pick')} options={mailboxes} onSelect={noop} />
      </State>
      <State caption={t('design.state.choiceNav.signIn')}>
        <SignInWith
          providers={[
            { id: 'google', label: t('app.getStarted.google') },
            { id: 'apple', label: t('app.getStarted.apple') },
          ]}
          onSelect={noop}
        />
      </State>
    </Board>
  );
}
