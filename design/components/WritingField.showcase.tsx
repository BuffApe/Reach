import { useT } from '@buffcore/i18n/react';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';
import { WritingField } from './WritingField.tsx';

/**
 * The one long-text field, in every state: empty at three lines, one line of words, grown with
 * them, a reply at its most (eight lines, then it scrolls inside), line breaks, and Spanish.
 */
export function WritingFieldShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.writing.${key}`);
  const form = { label: t('app.questions.what'), onChange: noop };
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.writing.empty')}>
        <WritingField {...form} value="" placeholder={word('hint')} />
      </State>
      <State caption={t('design.state.writing.one')}>
        <WritingField {...form} value={word('one')} />
      </State>
      <State caption={t('design.state.writing.grown')}>
        <WritingField {...form} value={word('grown')} />
      </State>
      <State caption={t('design.state.writing.most')}>
        <WritingField
          label=""
          value={word('most')}
          onChange={noop}
          quiet
          minLines={2}
          maxLines={8}
        />
      </State>
      <State caption={t('design.state.writing.breaks')}>
        <WritingField label="" value={word('breaks')} onChange={noop} quiet />
      </State>
      <State caption={t('design.state.writing.spanish')}>
        <WritingField {...form} value={word('spanish')} />
      </State>
    </Board>
  );
}
