import { Chip, type IconName, type Tone } from '@buffcore/ui';

export type Consent = 'agreed' | 'waiting' | 'stopped';

export interface ConsentChipProps {
  consent: Consent;
  /** What the person said, in plain words ("OK to text", "Hasn't answered", "Asked us to stop"). */
  label: string;
}

const LOOK: Record<Consent, { tone: Tone; icon: IconName }> = {
  agreed: { tone: 'success', icon: 'shield-check' },
  waiting: { tone: 'info', icon: 'circle-help' },
  stopped: { tone: 'error', icon: 'hand' },
};

/** Whether a person agreed to hear from you. Never colour alone: an icon and a word. */
export function ConsentChip({ consent, label }: ConsentChipProps) {
  return (
    <Chip tone={LOOK[consent].tone} icon={LOOK[consent].icon} size="sm">
      {label}
    </Chip>
  );
}
