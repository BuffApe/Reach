import { useT } from '@buffcore/i18n/react';
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';
import { TemplatePicker, type TemplatePickerProps, VariableChip } from './TemplatePicker.tsx';

/** Every state of the template picker and the variable chip, light and dark. */
export function TemplatePickerShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.template.${key}`);
  const picker: TemplatePickerProps = {
    title: word('title'),
    templates: [
      { id: 'welcome', label: word('welcome'), preview: word('welcomePreview') },
      { id: 'shipped', label: word('shipped'), preview: word('shippedPreview') },
    ],
    blankLabel: word('blank'),
    selected: null,
    onSelect: noop,
    noneLabel: word('none'),
    previewLabel: word('preview'),
  };
  const chip = (state: 'filled' | 'empty' | 'unknown', preview: boolean) => (
    <VariableChip
      name={word('firstName')}
      state={state}
      value={state === 'filled' ? word('sampleName') : undefined}
      preview={preview}
      emptyLabel={word('emptyVar')}
      unknownLabel={word('unknownVar')}
    />
  );
  /** A sentence with a variable chip in the middle of it. */
  const line = (state: 'filled' | 'empty' | 'unknown', preview: boolean) => (
    <View style={styles.line}>
      <Text>{word('hi')}</Text>
      {chip(state, preview)}
      <Text>{word('welcomeEnd')}</Text>
    </View>
  );
  return (
    <Board title={word('name')}>
      <State caption={t('design.state.template.with')}>
        <TemplatePicker {...picker} />
      </State>
      <State caption={t('design.state.template.chosen')}>
        <TemplatePicker {...picker} selected="welcome" />
      </State>
      <State caption={t('design.state.template.blank')}>
        <TemplatePicker {...picker} selected={null} />
      </State>
      <State caption={t('design.state.template.none')}>
        <TemplatePicker {...picker} templates={[]} />
      </State>
      <State caption={t('design.state.template.chip')}>{line('filled', false)}</State>
      <State caption={t('design.state.template.filled')}>{line('filled', true)}</State>
      <State caption={t('design.state.template.empty')}>{line('empty', true)}</State>
      <State caption={t('design.state.template.unknown')}>{line('unknown', false)}</State>
    </Board>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: theme.space['space-1'],
  },
}));
