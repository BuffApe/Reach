import { type Choice, ChoiceChips } from '../../../../design/components/ChoiceRows.tsx';

/**
 * How a playbook asks, when it can ask two ways (PLAY-06): Beta feedback asks everyone now, as an
 * update sent once, or each one who joins, as a playbook she turns on.
 */
export interface PlaybookWhen {
  /** Names the choice for screen readers. */
  label: string;
  options: readonly Choice[];
  selected: string;
  onSelect: (id: string) => void;
}

/** The choice at the top of the page: content chips, with the chosen one's line under them. */
export function PlaybookWhenChips({ w }: { w: PlaybookWhen }) {
  return (
    <ChoiceChips
      label={w.label}
      options={w.options}
      selected={w.selected}
      onSelect={w.onSelect}
      size="md"
    />
  );
}
