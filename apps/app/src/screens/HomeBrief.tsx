// The morning brief on Home (C-031, journey 3 step 1 and its end), in look C: three numbers that
// open their lists, then one Need you card (what has waited too long for anyone on the team, then
// the person's own moves), and what the AI did since yesterday with what it drew. Its rows are the
// inbox's own rows (`InboxRows`), so a row says on Home what it says in the inbox, and opens its
// thread. Home places the pieces.
import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { ConversationRow } from '../../../../design/components/ConversationRow.tsx';
import { Face } from '../../../../design/components/Face.tsx';
import { AiOffLine } from './AiOffLine.tsx';
import { BriefTile as Tile } from './BriefTile.tsx';
import { useRowProps } from './InboxRows.tsx';
import type { InboxRow } from './inbox-types.ts';
import type { Load } from './PageFrame.tsx';
import { useSize } from './size.tsx';

/** One conversation in the brief: the inbox's row, and for one at risk the day they last wrote. */
export interface BriefRow extends InboxRow {
  /** At risk: the day they wrote with no answer since ("Monday"), formatted with `Intl`. */
  waiting?: string;
}

export interface HomeBriefProps {
  /** Nothing has come in yet: one calm card says what the brief will hold. */
  first?: boolean;
  load?: Load;
  /** Offline: the time the brief is as of, formatted with `Intl`. */
  asOf?: string;
  /** Need you, Handled by AI and At risk, formatted with `Intl`. */
  counts: { need: string; handled: string; risk: string };
  /** What nobody on the team has answered for over a day, the longest waiting first. */
  risk: readonly BriefRow[];
  /** What is the person's own move, as For me orders it; the card lists the first few. */
  need: readonly BriefRow[];
  /** Who is looking, by full name: their own face leaves their own rows (HOME-17). */
  me: string;
  /** The other one on the team: their face (with its dot when online), and what they did, in words. */
  mate?: { name: string; hue?: number; line: string; online?: boolean };
  /**
   * What the AI did since yesterday: one line, then what it drew from the balance (none when it did
   * nothing); `off` says who switched it off and when.
   */
  ai: { line: string; cost?: string; off?: string };
  /** This host does not have the AI record route. */
  recordUnavailable?: boolean;
  /** The owner: "Turn the AI back on" is hers. */
  owner: boolean;
  /** Opens a row's thread. */
  onOpen: (id: string) => void;
  /** See all: the inbox's For me. */
  onNeedAll: () => void;
  /** See all: What the AI did. */
  onAi: () => void;
  /** The owner turns the AI back on, there and then (HOME-11). */
  onSwitch: () => void;
  /** It was just turned back on: said for a few seconds, with Undo. */
  backOn?: boolean;
  /** Undo: off again. */
  onOff?: () => void;
  onToastGone?: () => void;
  onRetry?: () => void;
}

/** The Need you card lists this many of her own moves; See all opens For me. */
export const NEED_SHOWN = 5;

/**
 * Need you's rows, each opening its thread: what has waited too long first, saying since when in
 * the risk ink and keeping who holds it; then her own moves, without her own face.
 */
function Rows({ p }: { p: HomeBriefProps }) {
  const t = useT();
  const row = useRowProps();
  const density = useSize() === 'phone' ? 'phone' : 'desk';
  return (
    <View>
      {[...p.risk, ...p.need.slice(0, NEED_SHOWN)].map((r, i) => {
        const props = row(r, density);
        return (
          <ConversationRow
            key={r.id}
            {...props}
            {...(r.waiting
              ? {
                  lead: t('app.home.brief.waiting', { day: r.waiting }),
                  leadGlyph: 'clock' as const,
                  leadTone: 'risk' as const,
                }
              : { holder: props.holder?.name === p.me ? undefined : props.holder })}
            density={density}
            divider={i > 0}
            onPress={() => p.onOpen(r.id)}
          />
        );
      })}
    </View>
  );
}

/** Who else is on it: the teammate's face, what they answered since yesterday and what they hold. */
function MateLine({ mate }: { mate: NonNullable<HomeBriefProps['mate']> }) {
  return (
    <View style={styles.mate}>
      <Face
        name={mate.name}
        hue={mate.hue}
        team
        size={32}
        presence={Boolean(mate.online)}
        ring="surface-sunken"
      />
      <View style={styles.grow}>
        <Text variant="body-sm">{mate.line}</Text>
      </View>
    </View>
  );
}

/** Loading, didn't load, or nothing yet: one card in the brief's place. */
function StateCard({ p }: { p: HomeBriefProps }) {
  const t = useT();
  const load = p.load ?? 'ready';
  if (load === 'loading') {
    return (
      <Card title={t('app.load.title')}>
        <Text color="text-muted">{t('app.home.brief.loading')}</Text>
      </Card>
    );
  }
  if (load === 'error') {
    return (
      <Card title={t('app.home.brief.error.title')}>
        <Text color="text-muted">{t('app.load.error.body')}</Text>
        <View style={styles.start}>
          <Button size="md" variant="secondary" onPress={p.onRetry}>
            {t('app.load.retry')}
          </Button>
        </View>
      </Card>
    );
  }
  return (
    <Card title={t('app.home.brief.first.title')}>
      <Text color="text-muted">{t('app.home.brief.first.body')}</Text>
      {p.asOf ? (
        <Text variant="caption" color="text-muted">
          {t('app.home.brief.asOf', { time: p.asOf })}
        </Text>
      ) : null}
    </Card>
  );
}

/** The brief is there to read: not loading, not failed, and something has come in. */
const ready = (p: HomeBriefProps) => !p.first && (p.load ?? 'ready') === 'ready';

/**
 * The brief's main part: the three numbers, each opening its list; then one Need you card, as the
 * comp has it (HOME-07): what has waited over a day first, then her own moves, the first few with
 * See all and the teammate at its foot. Loading, didn't load and nothing yet each take its place
 * as one card.
 */
export function BriefMain({ p }: { p: HomeBriefProps }) {
  const t = useT();
  if (!ready(p)) {
    return (
      <View style={styles.stack}>
        <StateCard p={p} />
      </View>
    );
  }
  const oldest = p.risk[0];
  return (
    <View style={styles.stack}>
      <View style={styles.tiles}>
        <Tile value={p.counts.need} label={t('app.home.brief.need')} onPress={p.onNeedAll} />
        {p.recordUnavailable ? null : (
          <Tile value={p.counts.handled} label={t('app.home.brief.handled')} onPress={p.onAi} />
        )}
        <Tile
          value={p.counts.risk}
          label={t('app.home.brief.risk')}
          risk={Boolean(oldest)}
          onPress={oldest ? () => p.onOpen(oldest.id) : undefined}
        />
      </View>
      {p.asOf ? (
        <Text variant="caption" color="text-muted">
          {t('app.home.brief.asOf', { time: p.asOf })}
        </Text>
      ) : null}
      <Card
        title={t('app.home.brief.need')}
        meta={t('app.home.brief.seeAll')}
        onMeta={p.onNeedAll}
        flush
        foot={p.mate ? <MateLine mate={p.mate} /> : undefined}
      >
        {p.risk.length + p.need.length > 0 ? (
          <Rows p={p} />
        ) : (
          <View style={styles.none}>
            <Text color="text-muted">{t('app.home.brief.need.none')}</Text>
          </View>
        )}
      </Card>
    </View>
  );
}

/**
 * What the AI did since yesterday: the record's own counts led by the Handled number, and what it
 * drew from the balance in one caption line, with See all to the record; nothing since yesterday is
 * one line (LIVE-04). Switched off, the record's own off line (who and when, and "Turn the AI back
 * on" for the owner). Shown only beside a brief to read.
 */
export function BriefAi({ p }: { p: HomeBriefProps }) {
  const t = useT();
  if (!ready(p) || (p.recordUnavailable && !p.ai.off)) return null;
  return (
    <Card
      title={t('app.aiRecord.title')}
      meta={p.recordUnavailable ? undefined : t('app.home.brief.seeAll')}
      onMeta={p.recordUnavailable ? undefined : p.onAi}
    >
      {p.ai.off ? <AiOffLine words={p.ai.off} onOn={p.owner ? p.onSwitch : undefined} /> : null}
      {p.recordUnavailable ? null : (
        <View style={styles.ai}>
          <Text tabular color={p.ai.cost ? 'text-body' : 'text-muted'}>
            {p.ai.line}
          </Text>
          {p.ai.cost ? (
            <Text variant="caption" color="text-muted" tabular>
              {p.ai.cost}
            </Text>
          ) : null}
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create((theme) => ({
  stack: { gap: theme.space['space-3'] },
  /** The three stand one height, whatever their words (LIVE-03). */
  tiles: { flexDirection: 'row', alignItems: 'stretch', gap: theme.space['space-2'] },
  mate: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-3'] },
  grow: { flex: 1, minWidth: 0 },
  none: { paddingHorizontal: theme.space['space-4'], paddingBottom: theme.space['space-4'] },
  start: { flexDirection: 'row' },
  ai: { gap: theme.space['space-1'] },
}));
