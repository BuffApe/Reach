import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { Card } from '../../../../design/components/Card.tsx';
import { Composer } from '../../../../design/components/Composer.tsx';
import { useComposerWords } from './composer-words.ts';
import { type Load, PageFrame } from './PageFrame.tsx';
import { UpdateHead } from './UpdateHead.tsx';

export interface UpdateViewProps {
  /** The people Reach chose, in a few words ("287 beta users · product updates"). */
  who: string;
  /** The address it goes from ("hello@lumennotes.example"), or what to do when there is none. */
  how: string;
  /** When it goes, short ("Tomorrow, 10:00 AM their time"). */
  when: string;
  subject: string;
  body: string;
  /** Her line's signature, shown under the body. */
  signature: string;
  /** Tomorrow at ten in each person's zone, or right now: chosen on the When line. */
  whenValue: 'later' | 'now';
  /** The two times she can pick: tomorrow at ten in each person's zone, or right now. */
  whenOptions?: readonly { id: string; label: string }[];
  /** Where the time zones come from, with a count for each ("212 from your file, ..."). */
  zones?: string;
  /** When it starts and ends in her time, so she knows what Undo can still stop. */
  span?: string;
  /** The lines it can go out from, and the one chosen. */
  lines?: readonly { id: string; label: string }[];
  line?: string;
  /** The draft was written from a release note she pasted. */
  fromNote?: boolean;
  load?: Load;
  offline?: boolean;
  /** Closes the task; the draft is kept. */
  onBack: () => void;
  onRetry?: () => void;
  onSubject: (text: string) => void;
  onBody: (text: string) => void;
  onWhen: (when: 'later' | 'now') => void;
  onLine?: (line: string) => void;
  /** Opens the people by name, where she can change the topic. */
  onWho?: () => void;
  /** On to the card: who, when, the cost and every check. */
  onReview: () => void;
}

/**
 * The draft (C-013, `/flows/send/[id]`), a task: the email as it will arrive, in one white card.
 * Its head says who gets it, when and from where, each line a tap from its choices; then the
 * subject between hairlines, every line of the AI's draft, and the signature. "Review before
 * sending" is the one primary, at the bottom where the thumb is.
 */
export function UpdateView(p: UpdateViewProps) {
  const t = useT();
  const words = useComposerWords();
  return (
    <PageFrame
      title={t('app.update.title')}
      onClose={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      wide
      writing
      primary={
        <Button
          size="lg"
          disabled={Boolean(p.offline) || p.body.trim() === ''}
          onPress={p.onReview}
        >
          {t('app.update.review')}
        </Button>
      }
    >
      <Card>
        <UpdateHead {...p} />
        {/* The email as it will arrive: the subject between hairlines, every line, the signature. */}
        <Composer
          shape="open"
          inPage
          mode="reply"
          subject={p.subject}
          subjectHint={t('design.composer.subject')}
          onSubject={p.onSubject}
          body={p.body}
          bodyHint={t('design.composer.hint')}
          onBody={p.onBody}
          signature={p.signature}
          status={p.offline ? 'offline' : 'editing'}
          onSend={p.onReview}
          words={{ ...words, send: t('app.update.review') }}
        />
      </Card>
      <Text variant="caption" color="text-muted">
        {t(p.fromNote ? 'app.update.drafted.bodyNote' : 'app.update.drafted.body')}
      </Text>
    </PageFrame>
  );
}
