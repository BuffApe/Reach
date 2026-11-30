import { useT } from '@buffcore/i18n/react';
import { Figure } from './Figure.tsx';
import { Board, State } from './ShowcaseKit.showcase.tsx';

export function FigureShowcase() {
  const t = useT();
  return (
    <Board title={t('design.figure.title')}>
      <State caption={t('design.state.cost')}>
        <Figure>{t('design.sample.cost')}</Figure>
      </State>
      <State caption={t('design.state.count')}>
        <Figure tone="strong">{t('design.sample.count')}</Figure>
      </State>
      <State caption={t('design.state.stat')}>
        <Figure tone="strong" size="stat">
          {t('design.sample.count')}
        </Figure>
      </State>
      <State caption={t('design.state.answer')}>
        <Figure tone="strong" size="lg">
          {t('design.sample.cost')}
        </Figure>
      </State>
      <State caption={t('design.state.record')}>
        <Figure mono>{t('design.sample.record')}</Figure>
      </State>
      <State caption={t('design.state.time')}>
        <Figure tone="muted" size="sm">
          {t('design.sample.time')}
        </Figure>
      </State>
    </Board>
  );
}
