import { useT } from '@buffcore/i18n/react';
import { Pane } from '../parts/Pane.tsx';
import {
  type MailBlock,
  MailBody,
  type MailBodyProps,
  MailImagesNote,
  MailUnder,
} from './MailBody.tsx';
import { MessageBubble } from './MessageBubble.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

type Kind =
  | 'waiting'
  | 'shown'
  | 'offline'
  | 'folded'
  | 'open'
  | 'files'
  | 'unconfirmed'
  | 'clipped';
const KINDS: readonly Kind[] = [
  'waiting',
  'shown',
  'offline',
  'folded',
  'open',
  'files',
  'unconfirmed',
  'clipped',
];

/** Every state of a mail, light and dark: a newsletter, a plain reply, files, a doubtful sender. */
export function MailBodyShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.mail.${key}`);
  const letter: MailBlock[] = [
    { kind: 'heading', id: 'h', text: word('heading') },
    { kind: 'image', id: 'i', alt: word('alt') },
    { kind: 'para', id: 'p', text: word('para') },
    { kind: 'link', id: 'l', text: word('link'), address: word('address') },
  ];
  const reply: MailBlock[] = [{ kind: 'para', id: 'r', text: word('reply') }];
  const make = (kind: Kind): MailBodyProps => ({
    blocks: ['folded', 'open', 'files'].includes(kind) ? reply : letter,
    images: kind === 'shown' ? 'shown' : kind === 'offline' ? 'offline' : 'waiting',
    unconfirmed: kind === 'unconfirmed' ? word('unconfirmed') : undefined,
    clipAt: kind === 'clipped' ? 2 : undefined,
    quoted: kind === 'folded' || kind === 'open' ? word('quoted') : undefined,
    quotedOpen: kind === 'open',
    files:
      kind === 'files'
        ? [
            {
              id: 'pdf',
              name: word('pdf'),
              meta: word('pdfMeta'),
              icon: 'file-text',
              action: word('open'),
            },
            {
              id: 'xls',
              name: word('sheet'),
              meta: word('sheetMeta'),
              icon: 'file-text',
              action: word('save'),
            },
          ]
        : undefined,
    onShowImages: noop,
    onAlwaysShow: noop,
    onWhole: noop,
    onQuoted: noop,
    onFile: noop,
    onLink: noop,
    words: {
      imagesWaiting: word('imagesWaiting'),
      showImages: word('showImages'),
      alwaysShow: word('alwaysShow'),
      imagesShort: word('imagesShort'),
      alwaysShort: word('alwaysShort'),
      imagesOffline: word('imagesOffline'),
      imageWaiting: word('imageWaiting'),
      earlier: word('earlier'),
      hideEarlier: word('hideEarlier'),
      clipped: word('clipped'),
      whole: word('whole'),
    },
  });
  return (
    <Board title={word('name')}>
      <State wide caption={t('design.state.mail.computer')}>
        <Pane>
          <MailBody {...make('waiting')} />
        </Pane>
      </State>
      <State caption={t('design.state.mail.phone')}>
        <MessageBubble
          shape="bubble"
          channel="email"
          direction="in"
          who={{ name: word('sender'), hue: 280 }}
          body=""
          time=""
          above={<MailImagesNote {...make('waiting')} />}
          content={<MailBody {...make('waiting')} size="body" imagesAbove />}
        />
      </State>
      <State caption={t('design.state.mail.plainPhone')}>
        <MessageBubble
          shape="bubble"
          channel="email"
          direction="out"
          who={{ name: word('sender'), hue: 25, team: true }}
          body={word('reply')}
          time=""
          under={<MailUnder {...make('files')} quoted={word('quoted')} size="body" end />}
        />
      </State>
      {KINDS.map((kind) => (
        <State key={kind} caption={t(`design.state.mail.${kind}`)}>
          <Pane>
            <MailBody {...make(kind)} size="body" />
          </Pane>
        </State>
      ))}
    </Board>
  );
}
