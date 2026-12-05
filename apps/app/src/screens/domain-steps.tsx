/**
 * The domain page's records as steps (START-14, C-139): where each stands, which records share one,
 * what a step not right shows, the line that says where the page stands, and the records as words
 * for someone who manages the domain for her.
 */
import type { T } from '@buffcore/i18n';
import { Text } from '@buffcore/ui';
import { View } from 'react-native';
import type { ReceiveProps } from './DomainReceive.tsx';
import type { RecordStatus } from './DomainRecord.tsx';
import type { DomainViewProps, RecordRow } from './DomainView.tsx';

/** The receiving record is out there to find, so the page's Check looks for it too. */
export const pendingOf = (r?: ReceiveProps) =>
  r?.state === 'records' || r?.state === 'waiting' || r?.state === 'wrong';

/** Where one step stands, from where the domain stands and what the last check saw of its records. */
function statusOf(p: DomainViewProps, rows: readonly RecordRow[]): RecordStatus {
  if (p.state === 'ready' || rows.every((r) => r.found)) return 'found';
  if (p.state === 'wrong' && rows.some((r) => r.id === p.wrongId)) return 'wrong';
  if (p.state === 'checking') return 'checking';
  return p.state === 'records' ? 'new' : 'waiting';
}

/**
 * The records as steps: records next to each other that do the same thing (signing's three) are one
 * step with one well, so six records read as four steps (START-14).
 */
export function stepsOf(records: readonly RecordRow[]): { r: RecordRow; also: RecordRow[] }[] {
  const steps: { r: RecordRow; also: RecordRow[] }[] = [];
  for (const r of records) {
    const last = steps.at(-1);
    if (last && last.r.purpose === r.purpose) last.also.push(r);
    else steps.push({ r, also: [] });
  }
  return steps;
}

/**
 * A step to draw. One not right shows only its records that aren't, the rest found, with how many
 * of its records were found under the well ("2 of 3 found", C-139).
 */
export function stepOf(p: DomainViewProps, r: RecordRow, also: readonly RecordRow[], t: T) {
  const all = [r, ...also];
  const status = statusOf(p, all);
  const missing = all.filter((x) => !x.found);
  const folding = status === 'wrong' && missing.length > 0 && missing.length < all.length;
  const [head = r, ...rest] = folding ? missing : all;
  const { type, name, value, hint, priority } = head;
  const progress = folding
    ? t('app.domain.foundOf', { found: all.length - missing.length, total: all.length })
    : undefined;
  return { purpose: r.purpose, type, name, value, hint, priority, also: rest, status, progress };
}

/** The records as plain words, for someone who manages the domain for her. */
export function shareTextOf(t: T, name: string, records: readonly RecordRow[]): string {
  return [
    t('app.domain.share.intro', { name, count: records.length }),
    ...records.map((r, i) =>
      [
        t('app.domain.recordN', { n: i + 1, purpose: r.purpose }),
        `${t('app.domain.type')}: ${r.type}`,
        `${t('app.domain.recordName')}: ${r.name}`,
        `${t('app.domain.value')}: ${r.value ?? r.hint ?? ''}`,
        ...(r.priority === undefined ? [] : [t('app.domain.priority', { n: r.priority })]),
      ].join('\n'),
    ),
  ].join('\n\n');
}

/** What the domain's state means and what to do, in a line or two: no box. */
export function Note(p: { title: string; body: string }) {
  return (
    <View>
      <Text weight="semibold" color="text-strong">
        {p.title}
      </Text>
      <Text variant="body-sm" color="text-muted">
        {p.body}
      </Text>
    </View>
  );
}
