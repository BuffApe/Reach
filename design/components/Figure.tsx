import { Text } from '@buffcore/ui';

export interface FigureProps {
  /** The count, cost, time or address, already formatted with `Intl` by the caller. */
  children: string;
  tone?: 'body' | 'muted' | 'strong';
  /**
   * `lg` is the answer a screen leads with (the balance); one per screen. `stat` is one of a few
   * answers side by side (a send's results): `heading-3`.
   */
  size?: 'sm' | 'md' | 'stat' | 'lg';
  /** Something she types or copies exactly, such as a DNS record: JetBrains Mono. Never a number. */
  mono?: boolean;
  /** Keep it to one line, cut at the end: a long value whose copy button carries all of it. */
  oneLine?: boolean;
}

const VARIANT = { sm: 'caption', md: 'body-sm', stat: 'heading-3', lg: 'heading-1' } as const;

/**
 * A count, a cost, a time or an address. Every one in Reach goes through this one component. It
 * draws in Inter, medium weight; `mono` draws what a person types or copies exactly (a DNS record)
 * in the theme's mono family.
 */
export function Figure({
  children,
  tone = 'body',
  size = 'md',
  mono = false,
  oneLine = false,
}: FigureProps) {
  return (
    <Text
      mono={mono}
      tabular
      variant={VARIANT[size]}
      weight="medium"
      color={tone === 'strong' ? 'text-strong' : tone === 'muted' ? 'text-muted' : 'text-body'}
      numberOfLines={oneLine ? 1 : undefined}
    >
      {children}
    </Text>
  );
}
