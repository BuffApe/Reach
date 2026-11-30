import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getTopics } from 'contacts-extension/contract';
import { getLook } from 'flows-extension/look-contract';
import { changeUpdate, getUpdate, listUpdates } from 'flows-extension/update-contract';
import { useEffect, useRef, useState } from 'react';
import { oneLine, signatureFor } from './look-frame.ts';
import { loadOf } from './topics.ts';
import type { UpdateViewProps } from './UpdateView.tsx';
import { hourText, momentText, QUIET, whenShort, whenText, whoText } from './update-words.ts';

/** Where a draft leads: back, to the people behind the count, and on to the card (C-014). */
export interface UpdateGo {
  onBack: () => void;
  onWho: () => void;
  onReview: () => void;
}

/** How long she stops typing before her words are saved, so a keystroke is never a request. */
const SAVE_AFTER_MS = 700;

type Typed = { id: string; subject: string; body: string };

/**
 * The AI's draft (C-013, `/flows/send/[id]`): who gets it and when, the draft in the composer, how it
 * goes and where each time zone came from. What she types is saved a moment after she stops, and
 * before she leaves; the time and the line are saved at once. Reviewing and sending are C-014 and C-015.
 */
export function useUpdate(id: string, go: UpdateGo): UpdateViewProps {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const read = useRoute(api, getUpdate, { params: { id } });
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const topics = useRoute(api, getTopics, {});
  const look = useRoute(api, getLook, {});
  const change = useAction(api, changeUpdate, [getUpdate.path, listUpdates.path]);
  const [typed, setTyped] = useState<Typed | null>(null);

  const view = read.data;
  const update = view?.update;
  // What she types belongs to this update; the saved words show until she types.
  const mine = typed?.id === id ? typed : null;
  const subject = mine?.subject ?? update?.subject ?? '';
  const body = mine?.body ?? update?.body ?? '';
  // Words that are not the saved ones, and that the server would take (it refuses an empty body).
  const unsaved =
    mine !== null &&
    mine.body.trim() !== '' &&
    (mine.subject !== update?.subject || mine.body !== update?.body)
      ? mine
      : null;

  const save = () => {
    if (unsaved) {
      change.mutate({ params: { id }, body: { subject: unsaved.subject, body: unsaved.body } });
    }
  };
  // The timer runs the latest `save`, and starts again only when the words change, not on every render.
  const latest = useRef(save);
  latest.current = save;
  const key = unsaved ? `${unsaved.subject}\u0000${unsaved.body}` : '';
  useEffect(() => {
    if (key === '') return;
    const timer = setTimeout(() => latest.current(), SAVE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [key]);

  const email = (lines.data?.items ?? []).filter((one) => one.kind === 'email');
  const chosen = email.find((one) => one.id === update?.lineId);
  const audience = view?.audience;
  const span = view?.span;
  const later = update?.when !== 'now';
  const failed = read.isError || lines.isError || change.isError;

  return {
    who: audience ? whoText(t, locale, audience, topics.data?.topics ?? []) : '',
    how: chosen ? chosen.address : t('app.update.how.none'),
    when: whenShort(t, locale, update?.when ?? 'later'),
    subject,
    body,
    signature: oneLine(signatureFor(look.data, chosen?.address, chosen?.ownerId)),
    whenValue: update?.when ?? 'later',
    whenOptions: [
      { id: 'later', label: whenText(t, locale, 'later') },
      { id: 'now', label: whenText(t, locale, 'now') },
    ],
    zones: audience
      ? t('app.update.zones', {
          file: audience.zones.file,
          area: audience.zones.area,
          business: audience.zones.business,
        })
      : undefined,
    span: later
      ? span
        ? t('app.update.span', {
            first: momentText(locale, span.first),
            last: momentText(locale, span.last),
          })
        : undefined
      : t('app.update.span.now', {
          from: hourText(locale, QUIET.from),
          to: hourText(locale, QUIET.to),
        }),
    lines: email.map((one) => ({ id: one.id, label: one.address })),
    line: chosen?.id,
    fromNote: update?.fromNote ?? false,
    load: loadOf(read.isPending, failed),
    onBack: () => {
      save();
      go.onBack();
    },
    onRetry: () => {
      change.reset();
      void read.refetch();
      void lines.refetch();
    },
    onSubject: (text) => setTyped({ id, subject: text, body }),
    onBody: (text) => setTyped({ id, subject, body: text }),
    onWhen: (when) => {
      if (!change.isPending) change.mutate({ params: { id }, body: { when } });
    },
    onLine: (lineId) => {
      if (!change.isPending) change.mutate({ params: { id }, body: { lineId } });
    },
    onWho: () => {
      save();
      go.onWho();
    },
    onReview: () => {
      save();
      go.onReview();
    },
  };
}
