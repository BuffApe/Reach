import { useT } from '@buffcore/i18n/react';
import { DESK, type DeskSample } from './DeskData.showcase.ts';
import {
  ListSample,
  PersonSample,
  Scroll,
  ThreadSample,
  ViewsSample,
} from './DeskKit.showcase.tsx';
import { ListDetail } from './ListDetail.tsx';
import { Board, Stage, State } from './ShowcaseKit.showcase.tsx';

/** The desk on a computer, with and without a conversation chosen; a tablet; a phone. */
export function ListDetailShowcase({ sample = DESK }: { sample?: DeskSample }) {
  const t = useT();
  const hint = t('design.listDetail.hint');
  return (
    <Board title={t('design.listDetail.name')}>
      <State caption={t('design.state.desk.computer')} wide>
        <Stage height={720}>
          <ListDetail
            size="desktop"
            views={<ViewsSample sample={sample} />}
            list={<ListSample sample={sample} />}
            detail={
              <Scroll>
                <ThreadSample sample={sample} />
              </Scroll>
            }
            person={
              <Scroll>
                <PersonSample sample={sample} />
              </Scroll>
            }
            hint={hint}
          />
        </Stage>
      </State>
      <State caption={t('design.state.desk.none')} wide>
        <Stage height={420}>
          <ListDetail size="desktop" list={<ListSample sample={sample} />} hint={hint} />
        </Stage>
      </State>
      <State caption={t('design.state.desk.tablet')} wide>
        <Stage height={420}>
          <ListDetail
            size="tablet"
            list={<ListSample sample={sample} />}
            detail={
              <Scroll>
                <ThreadSample sample={sample} />
              </Scroll>
            }
            person={
              <Scroll>
                <PersonSample sample={sample} />
              </Scroll>
            }
            hint={hint}
          />
        </Stage>
      </State>
      <State caption={t('design.state.phoneList')}>
        <Stage height={420}>
          <ListDetail
            size="phone"
            list={<ListSample sample={sample} density="phone" />}
            hint={hint}
          />
        </Stage>
      </State>
      <State caption={t('design.state.phoneDetail')}>
        <Stage height={420}>
          <ListDetail
            size="phone"
            list={<ListSample sample={sample} />}
            detail={
              <Scroll>
                <ThreadSample sample={sample} />
              </Scroll>
            }
            hint={hint}
          />
        </Stage>
      </State>
    </Board>
  );
}
