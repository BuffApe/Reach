import { useT } from '@buffcore/i18n/react';
import {
  Composer,
  type ComposerAttachment,
  type ComposerProps,
  type ComposerStatus,
} from './Composer.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

type Kind =
  | 'empty'
  | 'typing'
  | 'note'
  | 'file'
  | 'uploading'
  | 'tooBig'
  | 'scheduled'
  | 'remind'
  | 'warn'
  | ComposerStatus;
const KINDS: readonly Kind[] = [
  'empty',
  'typing',
  'note',
  'file',
  'uploading',
  'tooBig',
  'scheduled',
  'remind',
  'warn',
  'sending',
  'sent',
  'failed',
  'offline',
];
const STATUS: Partial<Record<Kind, ComposerStatus>> = {
  sending: 'sending',
  sent: 'sent',
  failed: 'failed',
  offline: 'offline',
};

/** The files a state shows: one ready, one still going up, or one over the size limit. */
function filesOf(kind: Kind, word: (key: string) => string): ComposerAttachment[] {
  const file = { id: 'f', name: word('fileName'), size: word('fileSize') };
  if (kind === 'file') return [file];
  if (kind === 'uploading') return [{ ...file, state: 'uploading', note: word('uploading') }];
  if (kind !== 'tooBig') return [];
  return [
    {
      id: 'v',
      name: word('bigName'),
      size: word('bigSize'),
      state: 'too-big',
      note: word('tooBig'),
    },
  ];
}

/** Every state of the composer, light and dark: a reply on a computer, a note, an update's email. */
export function ComposerShowcase() {
  const t = useT();
  const word = (key: string) => t(`design.composer.${key}`);
  const maya = { name: word('maya'), hue: 25, team: true };
  const priya = { name: word('priya'), hue: 270 };

  /** The composer in one state, with sample words. */
  const make = (kind: Kind): ComposerProps => {
    const note = kind === 'note';
    return {
      mode: note ? 'note' : 'reply',
      onMode: noop,
      from: { label: word('fromSample'), person: maya },
      onFrom: noop,
      to: { label: priya.name, person: priya },
      onTo: noop,
      onCopies: noop,
      body: kind === 'empty' ? '' : word(note ? 'noteBody' : 'replyBody'),
      bodyHint: word(note ? 'noteHint' : 'replyHint'),
      onBody: noop,
      attachments: filesOf(kind, word),
      held: kind === 'uploading' || kind === 'tooBig',
      onAttach: noop,
      onRemove: noop,
      onLater: noop,
      onRemind: noop,
      scheduledNote: kind === 'scheduled' ? word('scheduledNote') : undefined,
      remindNote: kind === 'remind' ? word('remindNote') : undefined,
      checks: word(kind === 'warn' ? 'checksWarn' : 'checks'),
      checksStatus: kind === 'warn' ? 'warning' : 'pass',
      cost: word('costSample'),
      status: STATUS[kind] ?? 'editing',
      onSend: noop,
      onUndo: noop,
      words: {
        reply: word('reply'),
        note: word('note'),
        from: word('from'),
        to: word('to'),
        private: word('onlyTeam'),
        attach: word('attach'),
        remove: word('remove'),
        later: word('sendLater'),
        remind: word('remind'),
        more: word('more'),
        close: word('close'),
        copies: word('copies'),
        copiesShort: word('copiesShort'),
        send: note ? word('post') : kind === 'scheduled' ? word('schedule') : word('send'),
        sending: word('sending'),
        sent: word('sent'),
        undo: word('undo'),
        failed: word('failed'),
        offline: word('offline'),
      },
    };
  };
  const typing = make('typing');
  const phone = { ...typing, shape: 'sheet' as const, to: undefined };

  return (
    <Board title={word('name')}>
      <State wide caption={t('design.state.cmp.computer')}>
        <Composer {...typing} words={{ ...typing.words, sendKey: word('sendKey') }} />
      </State>
      <State caption={t('design.state.cmp.phone')}>
        <Composer {...phone} body="" />
      </State>
      <State caption={t('design.state.cmp.phoneTyping')}>
        <Composer {...phone} />
      </State>
      <State caption={t('design.state.cmp.phoneNote')}>
        <Composer {...make('note')} shape="sheet" />
      </State>
      <State wide caption={t('design.state.cmp.open')}>
        <Composer
          {...typing}
          shape="open"
          onMode={undefined}
          from={undefined}
          to={undefined}
          subject={word('subjectSample')}
          subjectHint={word('subject')}
          onSubject={noop}
          body={word('emailBody')}
          bodyHint={word('hint')}
          signature={word('signed')}
        />
      </State>
      {KINDS.map((kind) => (
        <State key={kind} caption={t(`design.state.cmp.${kind}`)}>
          <Composer {...make(kind)} />
        </State>
      ))}
      <State caption={t('design.state.cmp.update')}>
        <Composer
          {...typing}
          onMode={undefined}
          from={undefined}
          to={undefined}
          subject={word('subjectSample')}
          subjectHint={word('subject')}
          onSubject={noop}
          body={word('emailBody')}
          bodyHint={word('hint')}
          checks={undefined}
          cost={undefined}
          onAttach={undefined}
          onLater={undefined}
          words={{ ...typing.words, send: word('review') }}
        />
      </State>
    </Board>
  );
}
