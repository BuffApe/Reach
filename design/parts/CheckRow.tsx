// One row of a list whose rows can be chosen (design/components/SelectableList.tsx): its checkbox,
// in a column of its own or in the face's place, and the row itself, which opens or chooses.
import { Icon } from '@buffcore/ui';
import { type ReactNode, useState } from 'react';
import { type GestureResponderEvent, Pressable, View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';

/** What the row draws: as is, or told when the checkbox stands in its face's place. */
export type CheckRowContent = ReactNode | ((check: boolean) => ReactNode);

export interface CheckRowProps {
  /** Said aloud, for the row and for its checkbox. */
  label: string;
  content: CheckRowContent;
  /** Chosen now. */
  on: boolean;
  /** Something in the list is chosen: every row shows its checkbox. */
  selecting: boolean;
  /**
   * `face`: the checkbox stands in the face's place, `faceLane` px wide at the row's start, on hover
   * or focus and on every row once one is chosen (Front, Gmail). `true`: a column of its own before
   * every row. Left out: that column only while something is chosen.
   */
  checks?: boolean | 'face';
  faceLane?: number;
  onCheck: (event: GestureResponderEvent) => void;
  onPress: (event: GestureResponderEvent) => void;
  onLongPress: () => void;
}

export function CheckRow(p: CheckRowProps) {
  const [rowHover, setRowHover] = useState(false);
  const [boxHover, setBoxHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const face = p.checks === 'face';
  const shown = face ? p.on || p.selecting || rowHover || boxHover || focus : true;
  const column = !face && (p.checks === true || p.selecting);
  const content = typeof p.content === 'function' ? p.content(face && shown) : p.content;
  return (
    <View style={styles.row(p.on)}>
      {face || column ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: p.on }}
          role="checkbox"
          aria-checked={p.on}
          accessibilityLabel={p.label}
          onPress={p.onCheck}
          onHoverIn={() => setBoxHover(true)}
          onHoverOut={() => setBoxHover(false)}
          onFocus={() => setFocus(true)}
          onBlur={() => setFocus(false)}
          style={face ? styles.face(p.faceLane ?? 0) : styles.target}
        >
          {shown ? (
            <View style={styles.box(p.on, face)}>
              {p.on ? <Icon name="check" size="sm" color="text-inverse" /> : null}
            </View>
          ) : null}
        </Pressable>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={p.label}
        accessibilityState={{ selected: p.on }}
        onPress={p.onPress}
        onLongPress={p.onLongPress}
        onHoverIn={() => setRowHover(true)}
        onHoverOut={() => setRowHover(false)}
        onFocus={() => setFocus(true)}
        onBlur={() => setFocus(false)}
        style={styles.content}
      >
        <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
          {content}
        </View>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** A chosen row is a fill, never an edge or the accent (DESIGN, depth). */
  row: (on: boolean) => ({
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.color[on ? 'surface-selected' : 'surface-panel'],
  }),
  content: { flex: 1, minWidth: 0 },
  target: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: theme.size.target,
    minHeight: theme.size.target,
  },
  /** Over the face's lane, the row's full height: the face's own tap chooses the row. */
  face: (lane: number) => ({
    position: 'absolute',
    zIndex: 1,
    top: 0,
    bottom: 0,
    start: 0,
    width: lane,
    alignItems: 'center',
    justifyContent: 'center',
  }),
  /** Ink when on: `surface-inverse` with a `text-inverse` check; 20 px in a face's place. */
  box: (on: boolean, face: boolean) => ({
    width: face ? theme.space['space-5'] : theme.size['icon-lg'],
    height: face ? theme.space['space-5'] : theme.size['icon-lg'],
    alignItems: 'center',
    justifyContent: 'center',
    // A box, never a radio: 4 px corners on the face's 20 px box.
    borderRadius: theme.radius[face ? 'radius-xs' : 'radius-control'],
    borderWidth: theme.border['border-width-control'],
    borderColor: theme.color[on ? 'surface-inverse' : 'border-control'],
    backgroundColor: theme.color[on ? 'surface-inverse' : 'surface-panel'],
  }),
}));
