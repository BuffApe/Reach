import { useT } from '@buffcore/i18n/react';
import { ConversationRow } from './ConversationRow.tsx';
import { DESK, type DeskSample, teamFace } from './DeskData.showcase.ts';
import { Pane, RowsSample } from './DeskKit.showcase.tsx';
import { Board, noop, State } from './ShowcaseKit.showcase.tsx';

/** Every state of a row: unread, chosen, replying, held or not, on a computer and on a phone. */
export function ConversationRowShowcase({ sample = DESK }: { sample?: DeskSample }) {
  const t = useT();
  const maya = teamFace(sample.maya);
  // The one who has waited longest (Marcus, since Sunday): Home's at risk, in the red ink.
  const waiting = sample.rows.at(-1);
  return (
    <Board title={t('design.row.name')}>
      <State caption={t('design.state.row.desk')} wide>
        <Pane width={368}>
          <RowsSample sample={sample} />
        </Pane>
      </State>
      <State caption={t('design.state.row.channels')}>
        <Pane width={368}>
          <ConversationRow
            channel="text"
            name={t('design.row.dana')}
            hue={150}
            snippet={t('design.row.danaPreview')}
            time={t('design.row.time1')}
            holder={maya}
            unread
            onPress={noop}
          />
          <ConversationRow
            channel="voicemail"
            name={t('design.row.caller')}
            snippet={t('design.row.callerPreview')}
            time={t('design.row.time3')}
            divider
            onPress={noop}
          />
        </Pane>
      </State>
      <State caption={t('design.state.row.phone')}>
        <Pane width={390}>
          <RowsSample sample={sample} density="phone" />
        </Pane>
      </State>
      {waiting ? (
        <State caption={t('design.state.row.risk')}>
          <Pane width={390}>
            <ConversationRow
              density="phone"
              name={waiting.name}
              initials={waiting.initials}
              hue={waiting.hue}
              snippet={waiting.snippet}
              lead={t('design.row.riskLead')}
              leadGlyph="clock"
              leadTone="risk"
              time={t('design.desk.sunday')}
              onPress={noop}
            />
          </Pane>
        </State>
      ) : null}
    </Board>
  );
}
