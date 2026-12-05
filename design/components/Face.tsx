import { face as fontFace, useTheme } from '@buffcore/ui';
import { type ElementType, useEffect, useRef } from 'react';
import { Image, View } from 'react-native';
import Svg, * as svg from 'react-native-svg';
import { StyleSheet } from 'react-native-unistyles';
import { Mark } from '../parts/Mark.tsx';

/**
 * The initials are SVG text, the one text a product color (`face-*-ink`) can fill: `@buffcore/ui`'s
 * `Text` takes only the semantic colors. BuffCore's test stand-in for react-native-svg has no
 * `Text`, so in tests the letters are a plain SVG `text` element.
 */
const Letters: ElementType = svg.Text ?? 'text';

/** The sizes a face comes in. At 20 and under it shows one letter. */
export type FaceSize = 20 | 24 | 32 | 40 | 56;

/** Who a face is of. */
export interface FacePerson {
  /** Their name: read aloud, and where the initials come from when `initials` is left out. */
  name: string;
  /** Their hue on the color wheel, 0 to 360. Left out, one is drawn from the name, always the same. */
  hue?: number;
  /** Up to two letters ("PN"); left out, the first letters of the first and last words. */
  initials?: string;
  /** A photo's address: it replaces the initials. */
  photo?: string;
  /** One of the team: a solid face with white initials. Everyone else is a soft tint. */
  team?: boolean;
  /**
   * The business itself, not a person (its shared addresses, what her product sent): the
   * workspace's mark in the face's place, its first letter on ink (DESIGN, the Mark, C-144).
   */
  mark?: boolean;
}

/** The ground a face sits on: its presence dot and badge are ringed in it. */
export type FaceGround = 'surface-panel' | 'surface-canvas' | 'surface-sunken' | 'surface-selected';

export interface FaceProps extends FacePerson {
  size?: FaceSize;
  /** Online: a `live` dot at the end. */
  presence?: boolean;
  ring?: FaceGround;
  /** A small face at the end (who holds it, who wrote it). */
  badge?: FacePerson;
}

/**
 * The hue at the middle of each face set in theme.ts (`face-1` … `face-8`). A person's hue picks
 * the set nearest to it round the wheel, so a face looks like their hue (a plain `hue / 45` put a
 * hue of 32, orange, in the red set). Change these with the sets.
 */
const SET_HUES = [10, 32, 50, 140, 180, 210, 270, 330];

/** The face set, 1 to 8, for a hue. */
export function faceSet(hue: number): number {
  const h = ((hue % 360) + 360) % 360;
  let best = 0;
  SET_HUES.forEach((center, i) => {
    if (arc(h, center) < arc(h, SET_HUES[best] ?? 0)) best = i;
  });
  return best + 1;
}

const arc = (a: number, b: number) => Math.min(Math.abs(a - b), 360 - Math.abs(a - b));

/** A hue for someone with none: the same name always gives the same hue. */
export function hueOf(name: string): number {
  let sum = 0;
  for (const ch of name) sum = (sum * 31 + (ch.codePointAt(0) ?? 0)) % 360;
  return sum;
}

/** The first letter of the first and the last word ("Priya Nair" is "PN", "maya@" is "M"). */
export function initialsOf(name: string): string {
  const letters = name
    .split(/\s+/)
    .map((word) => /[\p{L}\p{N}]/u.exec(word)?.[0] ?? '')
    .filter(Boolean);
  const first = letters[0] ?? '';
  const last = letters.length > 1 ? (letters[letters.length - 1] ?? '') : '';
  return (first + last).toLocaleUpperCase();
}

/** The small face beside each size. */
const BADGE: Record<FaceSize, number> = { 20: 10, 24: 12, 32: 16, 40: 20, 56: 24 };

/**
 * Marks the face as data on the web (`translate="no"`): its initials come from a name, never from
 * `t()`, so neither a translator nor the `en-XA` check takes them for words. A View passes no such
 * attribute and react-native-svg reads `translate` as a move, so it is set on the node once drawn.
 */
function useData() {
  const ref = useRef<View>(null);
  useEffect(() => {
    (ref.current as unknown as Partial<Element> | null)?.setAttribute?.('translate', 'no');
  }, []);
  return ref;
}

/**
 * Initials in a circle on the person's hue, or their photo, or the workspace's mark for the
 * business; with an optional dot and badge.
 */
export function Face({
  size = 32,
  presence = false,
  ring = 'surface-panel',
  badge,
  ...who
}: FaceProps) {
  const data = useData();
  return (
    <View ref={data} role="img" aria-label={who.name} style={styles.box(size)}>
      {who.mark ? <Mark name={who.name} size={size} /> : <Disc who={who} size={size} />}
      {presence ? <View style={styles.presence(ring)} /> : null}
      {badge ? (
        <View style={styles.badge(ring)}>
          <Disc who={badge} size={BADGE[size]} />
        </View>
      ) : null}
    </View>
  );
}

/** Inter's capital height, as a share of its size: it centers the letters on the circle. */
const CAP = 0.727;

function Disc({ who, size }: { who: FacePerson; size: number }) {
  const theme = useTheme();
  if (who.photo) return <Image source={{ uri: who.photo }} style={styles.disc(size, 0, false)} />;
  const set = faceSet(who.hue ?? hueOf(who.name));
  const team = Boolean(who.team);
  const all = Array.from(who.initials ?? initialsOf(who.name));
  const letters = all.slice(0, size <= 20 ? 1 : 2).join('');
  // Drawn in a 100-unit box, so the letters keep to the circle at any size: 38% of it for two, 50% for one.
  const em = letters.length > 1 ? 38 : 50;
  const side = size * theme.scale;
  return (
    <View style={styles.disc(size, set, team)}>
      <Svg width={side} height={side} viewBox="0 0 100 100" aria-hidden>
        <Letters
          x={50}
          y={50 + (em * CAP) / 2}
          textAnchor="middle"
          fontSize={em}
          fontWeight={String(theme.weight['weight-bold'])}
          fontFamily={fontFace(theme.font.body)}
          fill={team ? theme.tokens['face-on-solid'] : theme.tokens[`face-${set}-ink`]}
        >
          {letters}
        </Letters>
      </Svg>
    </View>
  );
}

/** Three `live` dots: someone on the team is replying. Their words sit beside them. */
export function LiveDots() {
  return (
    <View style={styles.dots} aria-hidden>
      <View style={styles.dot(0.4)} />
      <View style={styles.dot(0.7)} />
      <View style={styles.dot(1)} />
    </View>
  );
}

const styles = StyleSheet.create((theme) => ({
  box: (size: number) => ({ width: size * theme.scale, height: size * theme.scale }),
  disc: (size: number, set: number, team: boolean) => ({
    width: size * theme.scale,
    height: size * theme.scale,
    overflow: 'hidden',
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: set ? theme.tokens[`face-${set}${team ? '-solid' : ''}`] : 'transparent',
  }),
  /** An 8 px dot inside a 2 px ring of the ground. */
  presence: (ring: FaceGround) => ({
    position: 'absolute',
    end: -2,
    bottom: -2,
    width: 12,
    height: 12,
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-selected'],
    borderColor: theme.color[ring],
    backgroundColor: theme.tokens.live,
  }),
  badge: (ring: FaceGround) => ({
    position: 'absolute',
    end: -4,
    bottom: -4,
    borderRadius: theme.radius['radius-pill'],
    borderWidth: theme.border['border-width-selected'],
    borderColor: theme.color[ring],
  }),
  dots: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-1'] },
  dot: (opacity: number) => ({
    width: 4,
    height: 4,
    opacity,
    borderRadius: theme.radius['radius-pill'],
    backgroundColor: theme.tokens.live,
  }),
}));
