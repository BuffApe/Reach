import { useT } from '@buffcore/i18n/react';
import { Button } from '@buffcore/ui';
import { KeyboardSafe, KeyboardSafeSheet } from './KeyboardSafe.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';
import { WritingField } from './WritingField.tsx';

/**
 * What it holds, as it draws on the web: a screen's form, and a sheet's body with its action under
 * it. On an iPhone each rises with the keyboard; a snapshot has no keyboard, so a person checks it
 * on a phone.
 */
export function KeyboardSafeShowcase() {
  const t = useT();
  return (
    <Board title={t('design.keyboard.name')}>
      <State caption={t('design.state.keyboard.screen')}>
        <KeyboardSafe>
          <WritingField
            label={t('app.topics.about')}
            value={t('design.keyboard.about')}
            onChange={noop}
            help={t('app.topics.aboutHelp')}
          />
        </KeyboardSafe>
      </State>
      <State caption={t('design.state.keyboard.sheet')}>
        <KeyboardSafeSheet
          action={
            <Button size="lg" onPress={noop}>
              {t('app.waitlist.reward.save')}
            </Button>
          }
        >
          <WritingField
            label={t('app.waitlist.reward.label')}
            value={t('design.keyboard.reward')}
            onChange={noop}
          />
        </KeyboardSafeSheet>
      </State>
    </Board>
  );
}
