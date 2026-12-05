/** Templates (C-069): the store's templates mapped onto the views. */
import { formatDate } from '@buffcore/i18n';
import { TemplatesView } from '../apps/app/src/screens/TemplatesView.tsx';
import { TemplateView } from '../apps/app/src/screens/TemplateView.tsx';
import { rowWords } from '../apps/app/src/screens/templates-words.ts';
import { LINES } from './data/flows.ts';
import { NOW } from './data/ledger.ts';
import { maya } from './data/maya.ts';
import { lastEvents } from './data/product-data.ts';
import { PURPOSES, type Purpose, templates } from './data/templates.ts';
import { emailParts } from './email-parts.ts';
import { pickerOf } from './product-data-props.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { lastNow, lastSentNow, previewNow, sendNow } from './send-one-now.ts';
import { pickerFor } from './start-vars.ts';
import type { Page } from './store.ts';
import { fillWith } from './template-vars.ts';
import {
  factsOf,
  flowsUsing,
  heldText,
  lineFor,
  saveNote,
  usedNames,
  variablesNow,
} from './templates-facts.ts';
import {
  allTemplates,
  changed,
  currentOf,
  findTemplate,
  heldBy,
  versionsOf,
} from './templates-store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

const date = (c: Common, iso: string) => formatDate(c.locale, iso, { dateStyle: 'medium' });

/** The templates as the list shows them, on its own or beside the open one on the desk (SEND-13). */
const templateList = ({ page, dispatch, c }: Props) => {
  const all = allTemplates(page.reaches.tpl, templates);
  return {
    groups: PURPOSES.map((purpose) => ({
      purpose,
      rows: all
        .filter((x) => x.purpose === purpose)
        .map((x) => ({
          id: x.id,
          name: x.name || c.t('app.tpl.new'),
          // The live screen's meta line (SEND-14): what it sent, this year's day, the flows.
          last: rowWords(
            c.t,
            c.locale,
            {
              purpose: x.purpose,
              // Her product's own sends count in (C-137).
              last: lastNow(page, x) ?? null,
              usedBy: flowsUsing(page, x.id).map((f) => ({ name: f.name })),
            },
            Date.parse(NOW),
          ),
        })),
    })).filter((g) => g.rows.length > 0),
    onOpen: (id: string) => dispatch({ type: 'tpl-open', id }),
    onNew: () => dispatch({ type: 'tpl-new' }),
  };
};

export function TemplatesScreen(props: Props) {
  const { c } = props;
  return (
    <TemplatesView
      {...templateList(props)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('reaches')}
      onRetry={c.onRetry}
    />
  );
}

export function TemplateScreen({ page, dispatch, c }: Props) {
  const s = page.reaches.tpl;
  const x = findTemplate(s, s.open);
  if (!x) return null;
  const inUse = currentOf(s, x.id);
  const all = versionsOf(s, x.id);
  const mine = s.drafts.some((d) => d.id === x.id);
  // Once her product sent it, the preview and the call are that send's, never the sample's (C-137).
  const preview = previewNow(page, c, x.id, variablesNow(s, c, x.trigger));
  return (
    <TemplateView
      list={{ ...templateList({ page, dispatch, c }), open: x.id }}
      name={x.name || c.t('app.tpl.new')}
      onName={mine ? (text) => dispatch({ type: 'tpl-name', text }) : undefined}
      purposes={
        mine ? PURPOSES.map((id) => ({ id, label: c.t(`app.tpl.purpose.${id}`) })) : undefined
      }
      purpose={x.purpose}
      onPurpose={
        mine ? (id) => dispatch({ type: 'tpl-purpose', purpose: id as Purpose }) : undefined
      }
      lines={
        flowsUsing(page, x.id).length === 0 ? LINES.map((l) => ({ id: l, label: l })) : undefined
      }
      onLine={(line) => dispatch({ type: 'tpl-line', line })}
      firstSave={mine && all.length === 1}
      subject={s.subject}
      body={s.body}
      variables={preview.variables}
      previewFrom={preview.previewFrom}
      line={lineFor(page, x)}
      facts={factsOf(page, c, x)}
      usedBy={usedNames(page, c, x.id)}
      email={emailParts(page, c, lineFor(page, x), Boolean(x.trigger))}
      heldText={heldText(page, c, x.id, heldBy(s))}
      onVariableFallback={(name, text) => dispatch({ type: 'tpl-fallback', name, text })}
      picker={pickerFor(page, c, x.id, pickerOf(c, lastEvents))}
      onInsert={(name) => dispatch({ type: 'tpl-body', text: `${s.body} {${name}}`.trim() })}
      send={sendNow(page, c, x, preview.last)}
      lastSent={lastSentNow(page, c, x)}
      onCopy={(text) => void navigator.clipboard?.writeText(text).catch(() => {})}
      onNewKey={() => dispatch({ type: 'people-key' })}
      saveNote={saveNote(page, c, x)}
      saved={s.justSaved ? { n: inUse, back: all.at(-2)?.n } : undefined}
      // One she is adding has no versions until its first save, and nothing to test (C-135).
      versions={
        mine && !s.saved[x.id]?.length
          ? []
          : all.map((v) => ({ n: v.n, at: date(c, v.at), current: v.n === inUse }))
      }
      previewSubject={fillWith(s.subject, s.fallback)}
      me={maya.email}
      tested={s.tested}
      changed={changed(s)}
      load={c.load}
      offline={c.offline}
      onBack={c.go('templates')}
      onRetry={c.onRetry}
      onSubject={(text) => dispatch({ type: 'tpl-subject', text })}
      onBody={(text) => dispatch({ type: 'tpl-body', text })}
      onTest={() => dispatch({ type: 'tpl-test' })}
      onUse={(n) => dispatch({ type: 'tpl-use', n })}
      onSave={() => dispatch({ type: 'tpl-save' })}
    />
  );
}
