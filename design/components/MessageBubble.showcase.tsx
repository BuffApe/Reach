import { useT } from '@buffcore/i18n/react';
import { Pane } from '../parts/Pane.tsx';
import { MessageBubble } from './MessageBubble.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** A message in each shape, light and dark: a computer's mail blocks and fold, a phone's bubbles. */
export function MessageBubbleShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.bubble.${key}`);
  const priya = { name: word('priya'), hue: 270 };
  const maya = { name: word('maya'), hue: 25, team: true };
  const sam = { name: word('sam'), hue: 210, team: true };
  const ana = { name: word('ana'), hue: 140 };
  const voicemail = {
    channel: 'voicemail',
    direction: 'in',
    who: ana,
    channelLabel: t('design.channel.voicemail'),
    line: t('design.timeline.sales'),
    duration: word('duration'),
    summary: t('design.timeline.summary'),
    body: word('voicemailBody'),
    time: t('design.row.time3'),
  } as const;
  return (
    <Board title={word('name')}>
      <State wide caption={t('design.state.bubble.mail')}>
        <Pane>
          <MessageBubble
            shape="folded"
            channel="email"
            direction="out"
            who={maya}
            body={word('textBody')}
            time={t('design.row.time2')}
            onPress={noop}
          />
          <MessageBubble
            shape="mail"
            channel="email"
            direction="in"
            who={priya}
            to={word('toYou')}
            body={word('emailBody')}
            time={t('design.row.time1')}
          />
          <MessageBubble
            shape="mail"
            channel="email"
            direction="out"
            who={maya}
            to={word('toPriya')}
            subject={word('subject')}
            body={word('replyBody')}
            time={t('design.row.time1')}
          />
        </Pane>
      </State>
      <State wide caption={t('design.state.bubble.mailVoicemail')}>
        <Pane>
          <MessageBubble {...voicemail} shape="mail" />
        </Pane>
      </State>
      <State caption={t('design.state.bubble.theirs')}>
        <MessageBubble
          shape="bubble"
          channel="text"
          direction="in"
          who={priya}
          body={word('textBody')}
          time={t('design.row.time1')}
        />
      </State>
      <State caption={t('design.state.bubble.ours')}>
        <MessageBubble
          shape="bubble"
          channel="text"
          direction="out"
          who={sam}
          body={word('replyBody')}
          time={t('design.row.time1')}
          last={false}
        />
        <MessageBubble
          shape="bubble"
          channel="text"
          direction="out"
          who={sam}
          body={word('textBody')}
          time={t('design.row.time1')}
        />
      </State>
      <State caption={t('design.state.bubble.voicemail')}>
        <MessageBubble {...voicemail} shape="bubble" />
      </State>
    </Board>
  );
}
