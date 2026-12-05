import { useT } from '@buffcore/i18n/react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { MenuRows } from '../../../../design/components/MenuRows.tsx';
import { WorkspaceRow } from '../../../../design/components/WorkspaceRow.tsx';
import { moreGroups } from './more-rows.ts';
import { type Load, PageFrame } from './PageFrame.tsx';
import { useSize } from './size.tsx';

/**
 * Where her own address stands; `again`: a new email service asks for new records (C-139);
 * `server`: the server sends only from its own address, so hers never connects (C-144).
 */
export type AddressState = 'none' | 'ready' | 'skipped' | 'again' | 'server';

export interface MoreViewProps {
  /** What is left to spend, formatted with `Intl` by the route. */
  balance: string;
  address: AddressState;
  /** Her business's name, from what we read. */
  business: string;
  load?: Load;
  offline?: boolean;
  onRetry?: () => void;
  onBalance: () => void;
  /** Without it the row is left out: the screen it opens is not built yet. */
  onLines?: () => void;
  /** What Reach knows about the business (C-030); left out until that screen is built. */
  onKnows?: () => void;
  /** The AI (C-075): its dial for each kind of mail, and what it did; left out until it is built. */
  onAi?: () => void;
  /** Team (C-072); left out until that screen is built. */
  onTeam?: () => void;
  /** Layouts and signatures (C-088); left out until that screen is built. */
  onLook?: () => void;
  /** Her postal address (C-063): it is saved, or still to ask. Left out until that screen is built. */
  onPostal?: () => void;
  postalSaved?: boolean;
  onAddress?: () => void;
  onBusiness?: () => void;
  /** Alerts (C-024, More › Settings): what buzzes her phone; left out until that screen is built. */
  onAlerts?: () => void;
  /** Privacy (C-042, More › Settings): copies, and forgetting people who ask. */
  onPrivacy?: () => void;
  onSettings: () => void;
  /**
   * The workspace open and your place in it ("Teammate · Maya’s team"), with the way to switch
   * (C-126). Left out when there is only one: More is as it was.
   */
  switcher?: { name: string; line: string; onSwitch: () => void };
  /**
   * The workspace's name, for someone who isn't its Owner: the address and the business are the
   * workspace's, not his ("Lumen Notes’s address", PEOPLE-09). Left out for the Owner.
   */
  workspaceName?: string;
}

/**
 * More (plan/structure.md, PEOPLE-16): the workspace open, to switch, when there is another; then
 * three cards: the workspace's own things, you and your team, and Reach itself. Each row opens.
 * On a phone the cards stack with 56 px rows; on a computer they sit in two columns with the
 * desk's 44 px rows, so the page reads as a desk, never a phone list stretched.
 */
export function MoreView(p: MoreViewProps) {
  const t = useT();
  const size = useSize();
  const desk = size !== 'phone';
  const cards = moreGroups(t, p).map((g) => (
    <MenuRows key={g.id} title={g.title} items={g.items} desk={desk} />
  ));
  // The workspace's card stands alone at the start; the team's and Reach's share the end.
  const [first, ...rest] = cards;
  return (
    <PageFrame
      top
      title={t('design.nav.more')}
      width={size === 'desktop' ? 'reading' : undefined}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
    >
      {p.switcher ? (
        <Card>
          <WorkspaceRow
            first
            name={p.switcher.name}
            line={p.switcher.line}
            action={t('app.workspaces.switch')}
            onPress={p.switcher.onSwitch}
          />
        </Card>
      ) : null}
      {size === 'desktop' && rest.length > 0 ? (
        <View style={styles.columns}>
          <View style={styles.column}>{first}</View>
          <View style={styles.column}>{rest}</View>
        </View>
      ) : (
        cards
      )}
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  columns: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-6'] },
  column: { flex: 1, minWidth: 0, gap: theme.space['space-6'] },
}));
