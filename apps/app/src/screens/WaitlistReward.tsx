import { useT } from '@buffcore/i18n/react';
import { Button, Sheet, Text } from '@buffcore/ui';
import { KeyboardSafeSheet } from '../../../../design/components/KeyboardSafe.tsx';
import { StateLine } from '../../../../design/components/StateLine.tsx';
import { WritingField } from '../../../../design/components/WritingField.tsx';

/** The reward's sheet: her words, and the warning once people joined for another. */
export interface WaitlistRewardSheet {
  value: string;
  onChange: (value: string) => void;
  /** People joined for the old reward: said once, before it changes. */
  warn?: string;
  disabled?: boolean;
  error?: string;
  onSave: () => void;
  onClose: () => void;
}

/**
 * Changing the reward (C-035, Q10): what the business gives in its own words, never money from
 * Reach. Once people joined for another, it says so first and asks again; nobody is emailed. The
 * sheet rises with the keyboard, Save under her words (C-134).
 */
export function WaitlistReward({ s }: { s: WaitlistRewardSheet }) {
  const t = useT();
  return (
    <Sheet
      open
      title={t('app.waitlist.reward.sheet')}
      onClose={s.onClose}
      closeLabel={t('app.waitlist.close')}
    >
      <KeyboardSafeSheet
        action={
          <Button size="lg" disabled={s.disabled || s.value.trim() === ''} onPress={s.onSave}>
            {t(s.warn ? 'app.waitlist.reward.anyway' : 'app.waitlist.reward.save')}
          </Button>
        }
      >
        <WritingField
          label={t('app.waitlist.reward.label')}
          value={s.value}
          onChange={s.onChange}
          help={t('app.waitlist.reward.help')}
          error={s.error}
        />
        {s.warn ? (
          // A calm line, never a tinted box (PC-03).
          <StateLine tone="low" title={t('app.waitlist.reward.warnTitle')} body={s.warn} />
        ) : (
          <Text variant="body-sm" color="text-muted">
            {t('app.waitlist.reward.nobody')}
          </Text>
        )}
      </KeyboardSafeSheet>
    </Sheet>
  );
}
