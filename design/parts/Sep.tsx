// Small pieces Reach's parts share. They are not components of their own (no showcase): each is
// drawn inside the parts that use it, and its words are theirs.
import { Text } from '@buffcore/ui';

/** The quiet dot between the parts of one line ("287 people · tomorrow 10 AM · $0.03"). */
export function Sep() {
  return (
    <Text variant="caption" color="text-subtle" aria-hidden>
      ·
    </Text>
  );
}
