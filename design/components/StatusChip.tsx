import { Chip, type IconName, type Tone } from '@buffcore/ui';

export type Status = 'sent' | 'held' | 'paused';

export interface StatusChipProps {
  status: Status;
  /** The word people read ("Sent", "Held for you", "Paused"), through `t()`. */
  label: string;
}

const LOOK: Record<Status, { tone: Tone; icon: IconName }> = {
  sent: { tone: 'success', icon: 'circle-check' },
  held: { tone: 'attention', icon: 'clock' },
  paused: { tone: 'neutral', icon: 'pause' },
};

/** Where a message stands: sent, held for approval, or paused. Always an icon and a word. */
export function StatusChip({ status, label }: StatusChipProps) {
  return (
    <Chip tone={LOOK[status].tone} icon={LOOK[status].icon}>
      {label}
    </Chip>
  );
}
