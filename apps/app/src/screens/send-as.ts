import type { Option } from '@buffcore/ui';

/** Someone on the team, as the send-as card names and draws them. */
export interface SendAsPerson {
  name: string;
  first: string;
  hue: number;
}

/** A line of the record: a yes, an email sent with it, its end, or a try after it ended. */
export type SendAsRecordKind = 'granted' | 'used' | 'taken' | 'time' | 'removed' | 'tried';

export interface SendAsRecord {
  id: string;
  kind: SendAsRecordKind;
  /** When, formatted with `Intl` by the route. */
  when: string;
  /** A yes: when it ends, or null until she turns it off. */
  until?: string | null;
  /** An email sent as her: who it went to. */
  to?: string;
}

/** Who may send as the owner of an address (C-113), seen by the owner or by the teammate. */
export interface SendAsProps {
  /** Whose phone it is on: the address's owner (Maya), or the teammate (Sam). */
  viewer: 'owner' | 'teammate';
  owner: SendAsPerson;
  /** The teammate who may send as her; null while she is alone on the team. */
  mate: SendAsPerson | null;
  /** Nobody allowed, allowed now, or the last yes ended. */
  state: 'none' | 'allowed' | 'ended';
  /** How the last yes ended. */
  how?: 'taken' | 'time' | 'removed';
  /** Allowed: when it ends (`Intl`), or null until she turns it off. */
  until?: string | null;
  /** Ended: when. */
  endedAt?: string;
  /** The teammate tried to send as her after it ended: when. Nothing went. */
  triedAt?: string;
  /** The teammate asked her for a new yes. */
  asked?: boolean;
  /** Her address, as people see it. */
  address: string;
  /** The ends she can pick: a set time, or until she turns it off. */
  untilOptions: readonly Option[];
  /** The end chosen; empty after she took it back, until she picks one again. */
  selectedUntil: string;
  record: readonly SendAsRecord[];
  onUntil: (id: string) => void;
  onGrant: () => void;
  onTakeBack: () => void;
  /** Left out until asking the owner again can reach them: then the teammate has no button. */
  onAsk?: () => void;
  /** Alone on the team: invite someone first. */
  onInvite?: () => void;
}
