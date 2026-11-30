/**
 * What a flow is (C-068), as the build will keep it: its steps, where people come in from, who is
 * in it now, and the rule that takes them out. The sample flows are in `flows.ts`.
 */
import type { StepKind } from '../../design/components/Recipe.tsx';

/** What a "do" step does, so the screen can say it and offer its own settings. */
export type Act = 'send' | 'wait' | 'tell';

export interface StepRec {
  id: string;
  kind: StepKind;
  text: string;
  detail?: string;
  act?: Act;
  /** Send: the template, and the line it goes from. */
  template?: string;
  line?: string;
  /** Wait: how long, as an id (`1d`, `2d`, `3d`, `1w`). */
  wait?: string;
  /** Tell me: who, and how. */
  who?: string;
  how?: string;
}

export type FlowStatus = 'running' | 'waiting' | 'off';

/** Where the people who get in come from. */
export interface Source {
  kind: 'event' | 'stripe' | 'list';
  /** The product's event, by its name. */
  event?: string;
  /** When the last one came in, in minutes ago. */
  agoMinutes?: number;
  /** Reach is receiving them: a flow whose event is not connected cannot be turned on. */
  connected: boolean;
}

/** Someone in a flow, where they are, and what happens next. */
export interface FlowPerson {
  id: string;
  name: string;
  /** `left`: the flow's "stops for" rule took them out (`flow-now.ts`), and why. */
  state: 'waiting' | 'held' | 'replied' | 'left';
  /** When they got in. */
  entered: string;
  /** When the next email goes (local time), for someone waiting. */
  at?: string;
  why?: 'paid' | 'replied' | 'stopped';
  /** When they left. */
  left?: string;
}

/** What takes someone out of a flow before it ends. */
export type StopsFor = 'pays' | 'replies';

export interface FlowRec {
  id: string;
  name: string;
  status: FlowStatus;
  steps: StepRec[];
  /** How people get in, and when they leave, in her own words. */
  entry: string;
  exit: string;
  /** The rule the exit says: anyone who does one of these leaves (and nobody who stopped stays). */
  stopsFor: readonly StopsFor[];
  source: Source;
  /** Finished, replied and emails sent, and the people in it now (named). */
  finished: number;
  replied: number;
  sent: number;
  people: FlowPerson[];
  /** Sends held because a variable is empty, and which one. */
  holds: number;
  holdVar?: string;
  /** The sample flow a new one was made like, so turning both on can be warned about. */
  like?: string;
  /** Her product starts it (an API call, a webhook or the SDK). */
  transactional?: boolean;
  /**
   * What a marketing flow is about: it goes only to people who agreed to this topic and haven't
   * asked us to stop. `null` for a receipt, a code or a reset, which go to everyone they are for.
   */
  topic: string | null;
  /** The template its send step uses. */
  template?: string;
}
