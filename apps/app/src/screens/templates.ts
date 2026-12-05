import { useShell } from '@buffcore/app-shell';
import { formatDate } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getEvents } from 'contacts-extension/contract';
import { getPostalAddress, listFlows, listWaiting } from 'flows-extension/contract';
import { getLook } from 'flows-extension/look-contract';
import {
  createTemplate,
  getTemplate,
  listTemplates,
  saveTemplateVersion,
  testSendTemplate,
  updateTemplate,
  useTemplateVersion,
} from 'flows-extension/template-contract';
import { defaultLine, fill, heldBy, PURPOSES, type Purpose } from 'flows-extension/template-page';
import { getSite } from 'reach-extension/contract';
import { useState } from 'react';
import { emailFrame } from './look-frame.ts';
import { knownOf, pickerOf, previewEvent, variablesFor } from './product-data.ts';
import { templateCallOf } from './send-call.ts';
import type { TemplateViewProps } from './TemplateView.tsx';
import { heldWords, waitingFor } from './template-held.ts';
import { factsOf, saveNoteOf } from './template-notes.ts';
import { previewLine, sendKnown, useLastProductSend } from './template-sent.ts';
import { listWords } from './templates-words.ts';
import { loadOf } from './topics.ts';
import { useSendCall } from './use-send-call.ts';

/** Her words as she types them: the subject, the body, and her fallback for each variable. */
type Words = { key: string; subject: string; body: string; fallbacks: Record<string, string> };

/** Fallbacks that say something, as a version keeps them: an empty one is none. */
const said = (fallbacks: Readonly<Record<string, string>>) =>
  Object.fromEntries(Object.entries(fallbacks).filter(([, text]) => text.trim() !== ''));

const same = (a: Readonly<Record<string, string>>, b: Readonly<Record<string, string>>) =>
  JSON.stringify(Object.entries(said(a)).sort()) === JSON.stringify(Object.entries(said(b)).sort());

/** How many of her product's last events a template reads its examples from (C-135). */
const EXAMPLES = 50;

/**
 * One template (`id`), or a new one (no `id`): its words, the email as it arrives filled from her
 * product's own newest event (C-135; a made-up person before she has one), a test to her own address,
 * and its versions. Any variable, each with its own fallback; the picker offers what her product sent.
 * What she types is kept here until she saves; saving makes a new version, which a flow uses from then
 * on, and the way back to the one before is offered. A new template is made by its first save.
 */
export function useTemplate(
  id: string | undefined,
  onMade: (id: string) => void,
): Omit<TemplateViewProps, 'onBack'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const mine = id === undefined;
  const read = useRoute(api, getTemplate, { params: { id: id ?? '' } }, { enabled: !mine });
  const site = useRoute(api, getSite, {});
  const postal = useRoute(api, getPostalAddress, {});
  const look = useRoute(api, getLook, {});
  const lines = useRoute(api, listLines, { query: { limit: 100 } });
  const events = useRoute(api, getEvents, { query: { limit: EXAMPLES } });
  const flowList = useRoute(api, listFlows, {});
  const waits = useRoute(api, listWaiting, {});
  const stale = [getTemplate.path, listTemplates.path, listWaiting.path];
  const create = useAction(api, createTemplate, stale);
  const update = useAction(api, updateTemplate, stale);
  const save = useAction(api, saveTemplateVersion, stale);
  const choose = useAction(api, useTemplateVersion, stale);
  const test = useAction(api, testSendTemplate);
  const call = useSendCall();

  const [typed, setTyped] = useState<Words | null>(null);
  const [made, setMade] = useState<{ name: string; purpose: Purpose; line: string }>({
    name: '',
    purpose: 'updates',
    line: '',
  });
  const [tested, setTested] = useState('');
  const [notSent, setNotSent] = useState('');
  const [saved, setSaved] = useState<{ n: number; back: number | undefined } | null>(null);

  const template = read.data?.template;
  const versions = read.data?.versions ?? [];
  const current = versions.find((one) => one.n === template?.current);
  // What she types belongs to the version in use: saving, or going back, starts her words over from it.
  const key = `${id ?? 'new'}:${template?.current ?? 0}`;
  const words: Words =
    typed?.key === key
      ? typed
      : {
          key,
          subject: current?.subject ?? '',
          body: current?.body ?? '',
          fallbacks: { ...(current?.fallbacks ?? {}) },
        };
  const type = (over: Partial<Words>) => {
    setTyped({ ...words, ...over });
    setTested('');
    setNotSent('');
    setSaved(null);
  };

  const purpose = mine ? made.purpose : (template?.purpose ?? 'updates');
  const transactional = purpose === 'transactional';
  const business = site.data?.profile?.businessName ?? '';
  const texts = [words.subject, words.body];
  const flows = (template?.usedBy ?? []).map((flow) => flow.name);
  const usedBy = flows.length > 0 ? listWords(locale, flows) : t('app.tpl.usedBy.none');
  // The event that starts the email: the one her product sends to a flow that uses it (C-135).
  const used = new Set((template?.usedBy ?? []).map((flow) => flow.id));
  const start = (flowList.data?.items ?? []).find(
    (f) => used.has(f.id) && f.trigger.kind === 'event',
  )?.trigger;
  const kind = start?.kind === 'event' ? start.event : undefined;
  // Stripe's or her waitlist's start reads their own events, never her product's of that name (C-136).
  const from = start?.kind === 'event' ? (start.from ?? 'product') : undefined;
  const list = (events.data?.events ?? []).filter(
    (e) => !from || e.name !== kind || e.origin === from,
  );
  const example = previewEvent(list, texts, kind);
  // A template her product sent fills its preview from its newest send of it (C-144).
  const sent = useLastProductSend(mine ? undefined : id);
  const known = sent ? sendKnown(sent, business) : knownOf(example, business);
  const w = { t, locale };
  const waiting = waitingFor(id, waits.data?.items ?? [], list);

  const email = (lines.data?.items ?? []).filter((one) => one.kind === 'email');
  const active = email.filter((one) => one.status === 'active');
  // A template that names its line keeps it; else one a run her product starts may send from.
  const fallback = defaultLine(active) ?? email[0];
  const chosen = email.find((one) => one.id === template?.lineId) ?? fallback;
  const address = (postal.data?.address ?? '').split('\n').join(', ');
  const source = events.data?.source ?? null;
  const lastEvent = list[0];
  const failed =
    read.isError ||
    site.isError ||
    lines.isError ||
    create.isError ||
    update.isError ||
    save.isError ||
    choose.isError ||
    test.isError;
  const line = mine
    ? (email.find((one) => one.address === made.line) ?? fallback)?.address
    : chosen?.address;
  const held = heldBy(texts, known, words.fallbacks);
  const now = waiting ? heldWords(t, locale, waiting, usedBy) : undefined;
  const variables = variablesFor(w, texts, words.fallbacks, known, list, kind, from, !!sent);

  return {
    name: mine ? made.name : (template?.name ?? ''),
    ...(mine
      ? {
          onName: (name: string) => setMade({ ...made, name }),
          purposes: PURPOSES.map((one) => ({ id: one, label: t(`app.tpl.purpose.${one}`) })),
          onPurpose: (chosen: string) => {
            const next = PURPOSES.find((one) => one === chosen);
            if (next) setMade({ ...made, purpose: next });
          },
        }
      : {}),
    purpose,
    // She picks the address while no flow decides it; a flow's send step does that when one uses it.
    ...(flows.length === 0
      ? {
          lines: email.map((one) => ({ id: one.address, label: one.address })),
          onLine: (address: string) => {
            if (mine) return setMade({ ...made, line: address });
            const next = email.find((one) => one.address === address);
            if (next && !update.isPending)
              update.mutate({ params: { id: id ?? '' }, body: { lineId: next.id } });
          },
        }
      : {}),
    firstSave: mine,
    writing: mine || undefined,
    subject: words.subject,
    body: words.body,
    variables,
    line: line ?? '',
    // Her product's call and Last sent (C-137), on a template she has saved.
    ...(mine
      ? {}
      : templateCallOf(w, call, {
          name: template?.name ?? '',
          variables,
          known,
          transactional,
          flows,
          called: Boolean(sent),
          sent: read.data?.sent,
          since: versions[0]?.at,
        })),
    ...(transactional ? { facts: factsOf(t, locale, Boolean(source), lastEvent) } : {}),
    usedBy,
    // The email as it arrives: her layout and signature for the address it goes from (C-088).
    email: emailFrame(
      t,
      look.data,
      { address: line, ownerId: email.find((one) => one.address === line)?.ownerId },
      { transactional, postal: address, business },
    ),
    // An email that waits now leads; else what an empty variable would do to a send.
    ...(now
      ? { heldTitle: now.heldTitle, heldText: now.heldText }
      : { heldText: held?.state === 'empty' ? t('app.tpl.held.sample', { name: held.name }) : '' }),
    onVariableFallback: (name: string, text: string) =>
      type({ fallbacks: { ...words.fallbacks, [name]: text } }),
    picker: pickerOf(w, list, business, kind, from),
    onInsert: (name: string) => type({ body: `${words.body} {${name}}`.trim() }),
    ...previewLine(t, locale, sent, example),
    saveNote: saveNoteOf(t, {
      notSent,
      waiting: now?.saveNote,
      mine,
      flows: flows.length,
      transactional,
      usedBy,
    }),
    ...(saved ? { saved } : {}),
    versions: versions.map((one) => ({
      n: one.n,
      at: formatDate(locale, Date.parse(one.at), { dateStyle: 'medium' }),
      current: one.n === template?.current,
    })),
    previewSubject: fill(words.subject, known, words.fallbacks),
    me: tested,
    tested: tested !== '',
    changed: mine
      ? made.name.trim() !== '' && words.body.trim() !== ''
      : words.subject !== current?.subject ||
        words.body !== current?.body ||
        !same(words.fallbacks, current?.fallbacks ?? {}),
    load: loadOf(!mine && read.isPending, failed),
    onRetry: () => {
      for (const action of [create, update, save, choose, test]) action.reset();
      void read.refetch();
      void site.refetch();
      void lines.refetch();
      void events.refetch();
    },
    onSubject: (subject) => type({ subject }),
    onBody: (body) => type({ body }),
    onTest: () => {
      if (mine || test.isPending) return;
      test.mutate(
        {
          params: { id: id ?? '' },
          body: { subject: words.subject, body: words.body, fallbacks: said(words.fallbacks) },
        },
        {
          onSuccess: (answer) => {
            setTested(answer.status === 'sent' ? answer.to : '');
            setNotSent(answer.status === 'held' ? answer.text : '');
          },
        },
      );
    },
    onUse: (n) => {
      if (choose.isPending) return;
      setSaved(null);
      choose.mutate({ params: { id: id ?? '' }, body: { version: n } });
    },
    onSave: () => {
      if (save.isPending || create.isPending) return;
      const kept = { subject: words.subject, body: words.body, fallbacks: said(words.fallbacks) };
      if (mine) {
        const chosenLine = email.find((one) => one.address === line);
        create.mutate(
          {
            body: {
              purpose,
              name: made.name.trim(),
              ...kept,
              ...(chosenLine ? { lineId: chosenLine.id } : {}),
            },
          },
          { onSuccess: (answer) => onMade(answer.template.id) },
        );
        return;
      }
      save.mutate(
        { params: { id: id ?? '' }, body: kept },
        {
          onSuccess: (answer) =>
            setSaved({
              n: answer.template.current,
              back: answer.versions.at(-2)?.n,
            }),
        },
      );
    },
  };
}
