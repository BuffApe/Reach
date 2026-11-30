import { TextArea } from '@buffcore/admin-shell';
import { useT } from '@buffcore/i18n/react';

export interface ReasonFieldProps {
  value: string;
  onChange: (reason: string) => void;
  /** What to write, in a line: the prompt the field holds until staff type. */
  placeholder: string;
  /** OK was pressed with nothing written: the field asks for a reason. */
  tried?: boolean | undefined;
}

/**
 * Why, in a line (CONSOLE-03): the reason every write the audit keeps asks for, the refund's and the pause's alike.
 * Two rows, the note that only Reach's staff read it under the field (never in the placeholder, where it would go
 * once staff type), and "Say why first." once OK was pressed with it empty.
 */
export function ReasonField(p: ReasonFieldProps) {
  const t = useT();
  return (
    <TextArea
      label={t('admin.reach.why')}
      rows={2}
      value={p.value}
      onChange={p.onChange}
      placeholder={p.placeholder}
      help={t('admin.reach.whyHelp')}
      error={p.tried && !p.value.trim() ? t('admin.reach.whyFirst') : undefined}
    />
  );
}
