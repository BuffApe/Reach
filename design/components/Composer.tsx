import { TextField } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Docked } from '../composer/Docked.tsx';
import { Files } from '../composer/Files.tsx';
import { Foot } from '../composer/Foot.tsx';
import { Open } from '../composer/Open.tsx';
import { Top } from '../composer/Top.tsx';
import type { ComposerProps } from '../composer/types.ts';
import { WritingField } from './WritingField.tsx';

export type {
  ComposerAttachment,
  ComposerEnd,
  ComposerMode,
  ComposerProps,
  ComposerShape,
  ComposerStatus,
  ComposerWords,
} from '../composer/types.ts';

/**
 * The composer. As a card, inline at the foot of a thread pane: Reply or Note, one line with From
 * and To, the field, one quiet line with the checks and the cost, and Send. As a sheet, docked on a
 * phone's bottom edge in three rows. Open, inside a new email's sheet: the subject a line, the body
 * filling the rest. A note turns it the team's cream and says who sees it. No label over the field
 * and no stacked form; the AI's draft is a card above it (`DraftCard`).
 */
export function Composer(p: ComposerProps) {
  const status = p.status ?? 'editing';
  const busy = status === 'sending';
  const locked = busy || status === 'sent' || status === 'offline';
  const shape = p.shape ?? 'card';
  if (shape === 'sheet') return <Docked {...p} locked={locked} busy={busy} />;
  if (shape === 'open') return <Open {...p} locked={locked} busy={busy} />;
  const note = p.mode === 'note';
  return (
    <View style={styles.box(note)}>
      <Top {...p} locked={locked} />
      {!note && p.onSubject ? (
        // The field's own label is left empty: the hint in it says what it is, and is read aloud.
        <TextField
          label=""
          value={p.subject ?? ''}
          onChange={p.onSubject}
          placeholder={p.subjectHint}
          variant="quiet"
          disabled={locked}
        />
      ) : null}
      {/* From two lines it grows with her words: to eight in a reply or a note, twelve in an email. */}
      <WritingField
        label=""
        value={p.body}
        onChange={p.onBody}
        placeholder={p.bodyHint}
        quiet
        minLines={p.bodyRows ?? 2}
        maxLines={p.onSubject ? 12 : 8}
        disabled={locked}
      />
      <Files {...p} />
      {p.ask ?? <Foot {...p} locked={locked} busy={busy} />}
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: (note: boolean) => ({
    gap: theme.space['space-2'],
    padding: theme.space['space-3'],
    borderRadius: theme.radius['radius-panel'],
    borderWidth: note ? theme.border['border-width-hairline'] : 0,
    borderColor: note ? theme.tokens['note-edge'] : 'transparent',
    backgroundColor: note ? theme.tokens.note : theme.color['surface-panel'],
    boxShadow: theme.shadow['shadow-overlay'],
  }),
}));
