import { useShell } from '@buffcore/app-shell';
import { formatDate } from '@buffcore/i18n';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { listLines } from 'channels-extension/contract';
import { getEvents } from 'contacts-extension/contract';
import { getPostalAddress } from 'flows-extension/contract';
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
import {
  fill,
  heldBy,
  PURPOSES,
  type Purpose,
  sampleValues,
  variableRows,
} from 'flows-extension/template-page';
import { getSite } from 'reach-extension/contract';
import { useState } from 'react';
import { emailFrame } from './look-frame.ts';
import type { TemplateViewProps } from './TemplateView.tsx';
import { agoWords, listWords } from './templates-words.ts';
import { loadOf } from './topics.ts';

type Words = { key: string; subject: string; body: string; fallback: string };

/**
 * One template (`id`), or a new one (no `id`): its words, the email as it arrives with a made-up person, a test
 * to her own address, and its versions. What she types is kept here until she saves; saving makes a new
 * version, which a flow uses from then on, and the way back to the one before is offered. A new
 * template is made by its first save.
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
  const events = useRoute(api, getEvents, {}, { enabled: !mine });
  const stale = [getTemplate.path, listTemplates.path];
  const create = useAction(api, createTemplate, stale);
  const update = useAction(api, updateTemplate, stale);
  const save = useAction(api, saveTemplateVersion, stale);
  const choose = useAction(api, useTemplateVersion, stale);
  const test = useAction(api, testSendTemplate);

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
          fallback: current?.fallback ?? '',
        };
  const type = (over: Partial<Words>) => {
    setTyped({ ...words, ...over });
    setTested('');
    setNotSent('');
    setSaved(null);
  };

  const purpose = mine ? made.purpose : (template?.purpose ?? 'updates');
  const transactional = purpose === 'transactional';
  const values = sampleValues(site.data?.profile?.businessName);
  const texts = [words.subject, words.body];
  const rows = variableRows(texts, values);
  const word = words.fallback.trim();
  const held = heldBy(texts, values, words.fallback);
  const flows = (template?.usedBy ?? []).map((flow) => flow.name);
  const usedBy = flows.length > 0 ? listWords(locale, flows) : t('app.tpl.usedBy.none');

  const email = (lines.data?.items ?? []).filter((one) => one.kind === 'email');
  const chosen = email.find((one) => one.id === template?.lineId) ?? email[0];
  const address = (postal.data?.address ?? '').split('\n').join(', ');
  const source = events.data?.source ?? null;
  const lastEvent = events.data?.events[0];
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
    ? (email.find((one) => one.address === made.line) ?? email[0])?.address
    : chosen?.address;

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
    subject: words.subject,
    body: words.body,
    variables: rows.map((row) => {
      const used = row.state === 'empty' && word !== '';
      return {
        name: row.name,
        state: used ? 'filled' : row.state,
        value: used ? word : row.value,
        ...(row.source ? { source: t(`app.tpl.source.${row.source}`) } : {}),
      };
    }),
    line: line ?? '',
    ...(transactional
      ? {
          facts: {
            who: t('app.tpl.who.product'),
            connected: Boolean(source),
            link: !source
              ? t('app.tpl.link.off')
              : lastEvent
                ? t('app.tpl.link.on', { when: agoWords(locale, lastEvent.at) })
                : t('app.tpl.link.noneYet'),
            cost: t('app.tpl.cost.plain'),
          },
        }
      : {}),
    usedBy,
    // The email as it arrives: her layout and signature for the address it goes from (C-088).
    email: emailFrame(
      t,
      look.data,
      { address: line, ownerId: email.find((one) => one.address === line)?.ownerId },
      { transactional, postal: address, business: site.data?.profile?.businessName ?? '' },
    ),
    heldText: held?.state === 'empty' ? t('app.tpl.held.sample', { name: held.name }) : '',
    ...(rows.some((row) => row.state === 'empty') || word !== ''
      ? { fallback: words.fallback, onFallback: (text: string) => type({ fallback: text }) }
      : {}),
    saveNote: [
      notSent ? t('app.tpl.test.notSent', { why: notSent }) : '',
      mine
        ? t('app.tpl.saveNote.new')
        : flows.length === 0
          ? t('app.tpl.saveNote.none')
          : t(transactional ? 'app.tpl.saveNote.product' : 'app.tpl.saveNote.flows', {
              flows: usedBy,
            }),
    ]
      .filter(Boolean)
      .join(' '),
    ...(saved ? { saved } : {}),
    versions: versions.map((one) => ({
      n: one.n,
      at: formatDate(locale, Date.parse(one.at), { dateStyle: 'medium' }),
      current: one.n === template?.current,
    })),
    previewSubject: fill(words.subject, values, words.fallback),
    me: tested,
    tested: tested !== '',
    changed: mine
      ? made.name.trim() !== '' && words.body.trim() !== ''
      : words.subject !== current?.subject ||
        words.body !== current?.body ||
        words.fallback !== current?.fallback,
    load: loadOf(!mine && read.isPending, failed),
    onRetry: () => {
      for (const action of [create, update, save, choose, test]) action.reset();
      void read.refetch();
      void site.refetch();
      void lines.refetch();
    },
    onSubject: (subject) => type({ subject }),
    onBody: (body) => type({ body }),
    onTest: () => {
      if (mine || test.isPending) return;
      test.mutate(
        {
          params: { id: id ?? '' },
          body: { subject: words.subject, body: words.body, fallback: words.fallback },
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
      if (mine) {
        const chosenLine = email.find((one) => one.address === line);
        create.mutate(
          {
            body: {
              purpose,
              name: made.name.trim(),
              subject: words.subject,
              body: words.body,
              fallback: words.fallback,
              ...(chosenLine ? { lineId: chosenLine.id } : {}),
            },
          },
          { onSuccess: (answer) => onMade(answer.template.id) },
        );
        return;
      }
      save.mutate(
        {
          params: { id: id ?? '' },
          body: { subject: words.subject, body: words.body, fallback: words.fallback },
        },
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
