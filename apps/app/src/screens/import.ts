import { useShell } from '@buffcore/app-shell';
import { useLocale, useT } from '@buffcore/i18n/react';
import { useAction, useRoute } from '@buffcore/sdk/react';
import { createImport, getImport, matchColumn, startImport } from 'contacts-extension/contract';
import { useState } from 'react';
import type { ImportFileViewProps } from './ImportFileView.tsx';
import type { ImportReviewViewProps } from './ImportReviewView.tsx';
import { pickFile } from './import-pick.ts';
import type { Load } from './PageFrame.tsx';

/** What a column can mean, in the order the sheet lists them. */
const FIELDS = ['email', 'name', 'phone', 'signedUp', 'consent', 'none'] as const;
type Field = (typeof FIELDS)[number];

/** How often the review asks again while the worker brings the people in. */
const POLL_MS = 1500;

/** The loading and error states of what a screen reads and writes: `pending` is still waiting, `failed` went wrong. */
const loadOf = (pending: boolean, failed: boolean): Load =>
  pending ? 'loading' : failed ? 'error' : 'ready';

/**
 * A spreadsheet's columns (C-008): she picks a file, we read it and guess what each column is, and
 * she fixes the ones we got wrong. Nobody is added until she has seen the review.
 */
export function useImportFile(): Pick<
  ImportFileViewProps,
  | 'file'
  | 'rows'
  | 'columns'
  | 'fields'
  | 'editing'
  | 'emailMissing'
  | 'load'
  | 'onRetry'
  | 'onPick'
  | 'onEdit'
  | 'onCloseEdit'
  | 'onMatch'
> & { importId: string | undefined } {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const [id, setId] = useState<string>();
  const [editing, setEditing] = useState<string>();
  const read = useRoute(api, getImport, { params: { id: id ?? '' } }, { enabled: Boolean(id) });
  const create = useAction(api, createImport);
  const match = useAction(api, matchColumn);
  const made = read.data?.import;
  return {
    importId: id,
    file: made?.file,
    rows: made
      ? t('app.file.rows', { n: new Intl.NumberFormat(locale).format(made.review.rows) })
      : undefined,
    columns: (made?.columns ?? []).map((column) => ({
      header: column.header,
      sample: column.sample,
      field: column.field,
      fieldLabel: t(`app.field.${column.field}`),
      matched: column.field !== 'none',
    })),
    fields: FIELDS.map((field) => ({ id: field, label: t(`app.field.${field}`) })),
    editing,
    emailMissing: Boolean(made) && !made?.emailFound,
    load: loadOf(
      create.isPending || (Boolean(id) && read.isPending),
      create.isError || match.isError || read.isError,
    ),
    onRetry: () => {
      create.reset();
      match.reset();
      if (id) void read.refetch();
    },
    onPick: () => {
      void pickFile().then((picked) => {
        if (!picked) return;
        create.mutate(
          { body: { file: picked.name, text: picked.text } },
          { onSuccess: (answer) => setId(answer.import.id) },
        );
      });
    },
    onEdit: setEditing,
    onCloseEdit: () => setEditing(undefined),
    onMatch: (header, field) => {
      if (!id) return;
      match.mutate({ params: { id }, body: { header, field: field as Field } });
      setEditing(undefined);
    },
  };
}

/**
 * What bringing the people in will do, then what it did (C-008, C-010): new people, duplicates folded
 * into one (from Stripe, the people already there), rows that cannot be used, and the question about
 * those who did not answer. Nothing is assumed: the answer starts on "they haven't answered", and only
 * her choice says yes for them. Once she starts it, the worker brings them in and this asks again
 * until it is done.
 */
export function useImportReview(
  id: string,
): Omit<ImportReviewViewProps, 'onBack' | 'onClose' | 'onPeople' | 'onMore'> {
  const t = useT();
  const { locale } = useLocale();
  const { api } = useShell();
  const [answer, onAnswer] = useState<'yes' | 'unsure'>('unsure');
  const [typed, onWhere] = useState<string>();
  const read = useRoute(
    api,
    getImport,
    { params: { id } },
    {
      refetchInterval: (query) => (query.state.data?.import.status === 'running' ? POLL_MS : false),
    },
  );
  const start = useAction(api, startImport);
  const made = read.data?.import;
  const review = made?.review;
  const n = (value: number) => new Intl.NumberFormat(locale).format(value);
  const source = made?.source === 'stripe' ? 'stripe' : 'spreadsheet';
  // The note behind a yes starts as where they came from: Stripe, for her customers.
  const where = typed ?? (source === 'stripe' ? (made?.file ?? '') : '');
  return {
    source,
    rows: n(review?.rows ?? 0),
    people: n(review?.people ?? 0),
    merged: n(review?.merged ?? 0),
    // A Stripe customer is named as Stripe names them; a file's row is its number.
    unusable: (review?.unusable ?? []).map((row) => ({
      row: row.name ? row.name : t('app.review.row', { n: n(row.row) }),
      reason: t(`app.reason.${row.reason}`),
    })),
    unusableCount: n(review?.unusable.length ?? 0),
    tag: made?.tag,
    said: review && review.said > 0 ? n(review.said) : undefined,
    blank: n(review?.blank ?? 0),
    noQuestion: review?.blank === 0,
    answer,
    where,
    done: made?.status === 'done',
    agreedAfter: n(made?.result?.agreed ?? 0),
    waitingAfter: n(made?.result?.waiting ?? 0),
    load: loadOf(read.isPending || made?.status === 'running', read.isError || start.isError),
    onRetry: () => {
      start.reset();
      void read.refetch();
    },
    onAnswer,
    onWhere,
    onImport: () => {
      if (start.isPending) return;
      start.mutate({ params: { id }, body: { answer, where } });
    },
  };
}
