// The views column's contract (design/components/SideRail.tsx): its places, groups and team.
import type { IconName } from '@buffcore/ui';
import type { FacePerson } from '../components/Face.tsx';

/** One place to go: a glyph or a face (an address's owner), its word, and how many wait there. */
export interface RailItem {
  key: string;
  label: string;
  icon?: IconName;
  face?: FacePerson;
  /** Already formatted with `Intl`. */
  count?: string;
}

/** Items that belong together, under an optional quiet head ("Addresses"). */
export interface RailGroup {
  key: string;
  head?: string;
  items: readonly RailItem[];
}

/** Someone on the team, at the foot: their face, name and what they are doing ("Replying to Dana"). */
export interface RailMate extends FacePerson {
  key: string;
  status: string;
  /** Online: a `live` dot on the face. */
  presence?: boolean;
  /** Writing back now: the status shows with live dots. */
  replying?: boolean;
}

export interface SideRailProps {
  /** The workspace open, at the top. */
  business: string;
  /** Opens the workspaces to switch to; left out when there is only one, so the head only names it. */
  onBusiness?: () => void;
  /** The search field's word; its key is "/". Left out, no search. */
  searchLabel?: string;
  onSearch?: () => void;
  /** The pen beside search (write something new), said aloud. */
  newLabel?: string;
  onNew?: () => void;
  groups: readonly RailGroup[];
  /** The current item, or several: each wears the raised chip. */
  current: string | readonly string[];
  /**
   * The section the current view is in (Inbox, while For me is open): ink and semibold, with no
   * chip, so one place reads "you are here" (SYS-11).
   */
  section?: string;
  onSelect?: (key: string) => void;
  /** The team at the foot, under its head ("Team"). */
  teamHead?: string;
  team?: readonly RailMate[];
  /** The balance at the very foot: its word and amount. */
  balanceLabel?: string;
  balance?: string;
  /** Running low or paused ("Running low"): said after the word with the warning glyph (HOME-04). */
  balanceHint?: string;
  onBalance?: () => void;
  /** `wide` (a computer: the views column, 216 px) or `compact` (a tablet: glyphs over words). */
  width?: 'compact' | 'wide';
}
