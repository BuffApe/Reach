/** Lines and one line: the store's page mapped onto the views (C-060). */
import { type LineRow, type LinesNote, LinesView } from '../apps/app/src/screens/LinesView.tsx';
import { LineView } from '../apps/app/src/screens/LineView.tsx';
import { type Hours, type Line, purposes, sharedDomain } from './data/lines.ts';
import { domain as sample } from './data/people.ts';
import { dayAt } from './day-words.ts';
import { forwardedRow } from './forward-screen.tsx';
import { canAdd, domainReady } from './lines-store.ts';
import type { Common, Dispatch } from './screen-common.ts';
import { ownedLine, ownedLines } from './sendas-lines.ts';
import { lineOwnerOf, purposeWord, rowPurpose, rowSendAs, signOf, usesOf } from './sendas-owner.ts';
import { sendAsOf } from './sendas-props.ts';
import type { Page } from './store.ts';

type Props = { page: Page; dispatch: Dispatch; c: Common };

/** Where an address lives: her domain, or the shared one before it is ready. */
function addressOf(line: Line, page: Page): string {
  const own = line.id !== 'shared';
  return `${line.local}@${own ? page.domain.name.trim() || sample.name : sharedDomain}`;
}

/** "Any time", or the hours in words with the times through `Intl`. */
export function hoursOf(hours: Hours, c: Common): string {
  if (hours.kind === 'any') return c.t('app.line.hours.any');
  const time = (hhmm: string) => {
    const [h = 0, m = 0] = hhmm.split(':').map(Number);
    return new Intl.DateTimeFormat(c.locale, { timeStyle: 'short' }).format(
      new Date(2026, 0, 5, h, m),
    );
  };
  return c.t('app.line.hours.weekdays', { from: time(hours.from), to: time(hours.to) });
}

export function LinesScreen({ page, dispatch, c }: Props) {
  const status = page.domain.status;
  const shown = ownedLines(page);
  const note: LinesNote = domainReady(status)
    ? 'ready'
    : shown.some((x) => x.status === 'waiting')
      ? 'waiting'
      : 'shared';
  return (
    <LinesView
      rows={[
        ...shown.map(
          (x): LineRow => ({
            id: x.line.id,
            address: addressOf(x.line, page),
            purpose: rowPurpose(page, x, c),
            status: x.status,
            owner: lineOwnerOf(page, x.owner),
            sendAs: rowSendAs(page, x, c),
          }),
        ),
        ...forwardedRow(page, c),
      ]}
      note={note}
      // Her Gmail or Outlook can always be forwarded in, until it is (C-099).
      canAdd={!domainReady(status) || canAdd(page.lines) || !page.forward.kept}
      load={c.load}
      offline={c.offline}
      onBack={c.go('more')}
      onRetry={c.onRetry}
      onOpen={(id) => dispatch({ type: 'lines-open', id })}
      onAdd={() => dispatch({ type: 'lines-add' })}
      onForward={page.forward.kept ? undefined : () => dispatch({ type: 'lines-forward' })}
      choosing={page.lines.choosing}
      onChoose={(open) => dispatch({ type: 'lines-choose', open })}
    />
  );
}

export function LineScreen({ page, dispatch, c }: Props) {
  const { t, locale } = c;
  const shown = ownedLine(page, page.lines.selected);
  if (!shown) return null;
  const { line, purpose, owner } = shown;
  const address = addressOf(line, page);
  return (
    <LineView
      address={address}
      status={shown.status}
      owner={lineOwnerOf(page, owner)}
      sendAs={
        owner.kind === 'member'
          ? sendAsOf(page, c, dispatch, { id: line.id, address, owner: owner.member })
          : undefined
      }
      sign={signOf(page, shown, address, c, dispatch)}
      purpose={purpose}
      purposes={purposes.map((id) => ({
        id,
        label: id === purpose ? purposeWord(page, shown, c) : t(`app.line.purpose.${id}`),
      }))}
      hours={hoursOf(line.hours, c)}
      can={t('app.line.can.email')}
      loginCodes={line.loginCodes}
      messages={
        shown.status === 'ready'
          ? [
              ...usesOf(page, line.id, c),
              ...line.messages.map((m) => ({
                id: m.id,
                direction: m.direction,
                who: m.who,
                subject: m.subject,
                time: dayAt(locale, m.at, true),
              })),
            ]
          : []
      }
      load={c.load}
      offline={c.offline}
      onBack={c.go('lines')}
      onRetry={c.onRetry}
      onPurpose={(id) =>
        dispatch({ type: 'lines-purpose', id: line.id, purpose: id as (typeof purposes)[number] })
      }
    />
  );
}
