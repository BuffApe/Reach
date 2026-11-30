import { SettingRow, Text } from '@buffcore/ui';
import { useState } from 'react';

/**
 * Who a flow may go to (C-068): a marketing flow only to people who agreed to its topic and haven't
 * asked us to stop; a receipt, a code or a reset to everyone it is for.
 */
export interface FlowAudience {
  /** "Only people who agreed to product updates", or "Everyone it is for: a receipt needs no yes". */
  rule: string;
  /** How many it reached or matches, and how many it skipped: "38 got it · 1 skipped". */
  counts: string;
  /** Each one skipped, with why ("Hana Okafor: asked us to stop, Nov 14, 2026"). */
  skipped: readonly string[];
}

/** The rule and its counts in one row; a tap shows who was skipped and why, in place. */
export function Audience({ a, first }: { a: FlowAudience; first?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <SettingRow
        first={first}
        icon="info"
        label={a.rule}
        help={a.counts}
        onPress={a.skipped.length > 0 ? () => setOpen(!open) : undefined}
      />
      {open
        ? a.skipped.map((line) => (
            <Text key={line} variant="body-sm" color="text-muted">
              {line}
            </Text>
          ))
        : null}
    </>
  );
}
