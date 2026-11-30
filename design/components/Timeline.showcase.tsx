import { useT } from '@buffcore/i18n/react';
import { Pane } from '../parts/Pane.tsx';
import type { FacePerson } from './Face.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';
import { Timeline, type TimelineItem, type TimelineProps } from './Timeline.tsx';

/** Every state of the timeline, light and dark: a computer's mail thread, a phone's chat, its states. */
export function TimelineShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.timeline.${key}`);
  const bubble = (key: string) => t(`design.bubble.${key}`);
  const priya = { name: bubble('priya'), hue: 270 };
  const dana = { name: word('dana'), hue: 140 };
  const maya = { name: bubble('maya'), hue: 25, team: true };
  const sam = { name: bubble('sam'), hue: 210, team: true };
  /** A message: an email on a computer, a text on a phone. */
  const said = (id: string, who: FacePerson, body: string, time: string, out = false) =>
    ({
      kind: 'message',
      id,
      channel: 'email',
      direction: out ? 'out' : 'in',
      who,
      to: out ? bubble('toPriya') : bubble('toYou'),
      body,
      time,
    }) satisfies TimelineItem;
  const text = (id: string, who: FacePerson, body: string, time: string, out = false) =>
    ({ ...said(id, who, body, time, out), channel: 'text' }) satisfies TimelineItem;
  const noteBy = (who: FacePerson, body: string): TimelineItem => ({
    kind: 'note',
    id: 'note',
    who,
    body,
    time: word('t3'),
  });
  const replying: TimelineItem = {
    kind: 'replying',
    id: 'live',
    who: sam,
    label: word('replying'),
  };
  const mail: TimelineItem[] = [
    said('m1', maya, bubble('textBody'), word('t1'), true),
    said('m2', priya, bubble('emailBody'), word('t2')),
    noteBy(sam, word('noteMention')),
    { kind: 'stage', id: 'st', label: word('stage'), time: word('t3') },
    replying,
  ];
  const chat: TimelineItem[] = [
    { kind: 'day', id: 'd', label: word('today') },
    text('c1', dana, word('chat1'), word('t1')),
    text('c2', dana, word('chat2'), word('t1')),
    text('c3', sam, word('reply'), word('t2'), true),
    noteBy(maya, word('noteBody')),
    replying,
  ];
  const voicemail: TimelineItem = {
    kind: 'message',
    id: 'voicemail',
    channel: 'voicemail',
    direction: 'in',
    who: dana,
    channelLabel: t('design.channel.voicemail'),
    line: word('sales'),
    summary: word('summary'),
    body: bubble('voicemailBody'),
    duration: bubble('duration'),
    time: word('t4'),
  };
  const ai = (low: boolean): TimelineItem => ({
    kind: 'ai',
    id: low ? 'ai-low' : 'ai',
    label: word('aiLabel'),
    detail: word(low ? 'aiDetailLow' : 'aiDetail'),
    confidence: low ? 'low' : 'high',
    confidenceLabel: word(low ? 'low' : 'high'),
    time: word('t3'),
  });
  const mixed: TimelineItem[] = [
    { kind: 'day', id: 'd1', label: word('yesterday') },
    { kind: 'event', id: 'ev', label: word('event'), time: word('t1') },
    {
      kind: 'call',
      id: 'call',
      label: word('missed'),
      detail: word('noVoicemail'),
      channelLabel: `${word('phone')} · ${word('sales')}`,
      time: word('t2'),
    },
    { kind: 'day', id: 'd2', label: word('today') },
    voicemail,
    { kind: 'holder', id: 'h', label: word('holder'), who: sam },
    ai(false),
  ];
  const common: Omit<TimelineProps, 'items'> = {
    onRetry: noop,
    words: {
      private: word('private'),
      loading: t('design.selectable.loading'),
      loadingBody: word('loadingBody'),
      emptyTitle: word('emptyTitle'),
      emptyBody: word('emptyBody'),
      errorTitle: word('errorTitle'),
      errorBody: t('design.selectable.errorBody'),
      retry: t('design.selectable.retry'),
    },
  };
  return (
    <Board title={word('name')}>
      <State wide caption={t('design.state.tlComputer')}>
        <Pane>
          <Timeline {...common} layout="mail" items={mail} />
        </Pane>
      </State>
      <State caption={t('design.state.tlPhone')}>
        <Timeline {...common} layout="chat" items={chat} />
      </State>
      <State wide caption={t('design.state.tlMixed')}>
        <Pane>
          <Timeline {...common} layout="mail" items={mixed} />
        </Pane>
      </State>
      <State caption={t('design.state.tlLong')}>
        <Timeline
          {...common}
          layout="chat"
          items={chat.slice(1)}
          earlierLabel={word('earlier')}
          onEarlier={noop}
        />
      </State>
      <State caption={t('design.state.tlLowAi')}>
        <Timeline {...common} layout="chat" items={[ai(true)]} />
      </State>
      <State caption={t('design.state.tlLoading')}>
        <Timeline {...common} items={[]} status="loading" />
      </State>
      <State caption={t('design.state.tlEmpty')}>
        <Timeline {...common} items={[]} status="empty" />
      </State>
      <State caption={t('design.state.tlError')}>
        <Timeline {...common} items={[]} status="error" />
      </State>
    </Board>
  );
}
