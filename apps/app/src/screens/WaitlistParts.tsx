import { useT } from '@buffcore/i18n/react';
import type { ColorToken } from '@buffcore/tokens';
import { Button, Icon, IconButton, type IconName, Text } from '@buffcore/ui';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { Card } from '../../../../design/components/Card.tsx';
import { Figure } from '../../../../design/components/Figure.tsx';
import { Head } from './PlaybookFold.tsx';
import { WaitlistLetIn, type WaitlistLetSheet } from './WaitlistLetIn.tsx';
import { WaitlistLine, type WaitlistLineProps } from './WaitlistLine.tsx';
import { WaitlistPreview, type WaitlistPreviewProps } from './WaitlistPreview.tsx';
import { WaitlistReward, type WaitlistRewardSheet } from './WaitlistReward.tsx';
import { WaitlistWelcome, type WaitlistWelcomeSheet } from './WaitlistWelcome.tsx';

export type { WaitlistLetSheet } from './WaitlistLetIn.tsx';
export type { WaitlistTop } from './WaitlistLine.tsx';
export type { WaitlistPreviewProps } from './WaitlistPreview.tsx';
export type { WaitlistRewardSheet } from './WaitlistReward.tsx';
export type { WaitlistWelcomeSheet } from './WaitlistWelcome.tsx';

/**
 * The waitlist's own part of its playbook page (C-035), around the frame's recipe: what waits, the
 * page's link and the code for her site, the reward in her words, and once people joined, the line:
 * who confirmed, who never did, who went to the end and why, the milestone, and the top by place.
 * Every word comes formatted from the route.
 */
export interface WaitlistPartsProps {
  /** What waits: confirmations while the balance is empty, or every email while sending is paused. */
  wait?: { title: string; body: string; action?: { label: string; onPress: () => void } };
  /** Once it is on: the page's link and the code for her site. */
  page?: {
    link: string;
    embed: string;
    copied?: 'link' | 'embed';
    onCopy: (what: 'link' | 'embed') => void;
  };
  /** The reward in her words; who was promised another; Edit is the Owner's. */
  reward: { text: string; promised?: string; onEdit?: () => void };
  /** A week on: the line's numbers, the milestone, and the top of it. */
  line?: WaitlistLineProps;
  /** Her page as her people see it: a miniature before it is on, and the page whole in a sheet. */
  preview?: WaitlistPreviewProps;
  /** Who she let in, and until when their invites work. */
  letIn?: string;
  /**
   * Welcome them when they join (C-136): what her welcome does, or would, in one line, and its one
   * button. Before it is made, the button opens its sheet (`sheet`), whose "Turn it on" makes it on
   * in one step; once made, it opens its flow.
   */
  welcome?: {
    line: string;
    action: string;
    onOpen: () => void;
    sheet?: WaitlistWelcomeSheet;
  };
  /** For a Teammate: what only the Owner does here. */
  only?: string;
  rewardSheet?: WaitlistRewardSheet;
  letSheet?: WaitlistLetSheet;
}

/** A glyph and its words: status is never a tinted box. */
function Line({
  icon,
  color,
  children,
}: {
  icon: IconName;
  color: ColorToken;
  children: ReactNode;
}) {
  return (
    <View style={styles.line}>
      <Icon name={icon} size="md" color={color} />
      <View style={styles.text}>{children}</View>
    </View>
  );
}

/** Rows in one card on a phone; between hairlines in a desk pane, which is already a card. */
function Rows({ desk, title, children }: { desk: boolean; title: string; children: ReactNode }) {
  return desk ? (
    <View style={styles.rows}>
      <Head desk>{title}</Head>
      {children}
    </View>
  ) : (
    <Card title={title}>{children}</Card>
  );
}

/** A value to copy: on one line at caption size, cut at the end, beside the button that has it all. */
function Copy({
  label,
  value,
  mono,
  onCopy,
}: {
  label: string;
  value: string;
  mono?: boolean;
  onCopy: () => void;
}) {
  return (
    <View style={styles.copy}>
      <View style={styles.text}>
        <Text variant="caption" color="text-muted">
          {label}
        </Text>
        <Figure size="sm" tone="strong" mono={mono} oneLine>
          {value}
        </Figure>
      </View>
      <IconButton icon="copy" label={label} onPress={onCopy} />
    </View>
  );
}

function PagePart({
  p,
  preview,
  desk,
}: {
  p: NonNullable<WaitlistPartsProps['page']>;
  preview?: WaitlistPreviewProps;
  desk: boolean;
}) {
  const t = useT();
  return (
    <Rows desk={desk} title={t('app.waitlist.page.title')}>
      <Copy label={t('app.waitlist.page.link')} value={p.link} onCopy={() => p.onCopy('link')} />
      <Copy
        label={t('app.waitlist.page.embed')}
        value={p.embed}
        mono
        onCopy={() => p.onCopy('embed')}
      />
      <Text variant="body-sm" color="text-muted">
        {p.copied ? t(`app.waitlist.page.copied.${p.copied}`) : t('app.waitlist.page.help')}
      </Text>
      {preview ? <WaitlistPreview v={preview} live /> : null}
    </Rows>
  );
}

function RewardPart({ r, desk }: { r: WaitlistPartsProps['reward']; desk: boolean }) {
  const t = useT();
  return (
    <Rows desk={desk} title={t('app.waitlist.reward.title')}>
      <Text weight="semibold" color="text-strong">
        {r.text}
      </Text>
      <Text variant="body-sm" color="text-muted">
        {t('app.waitlist.reward.help')}
      </Text>
      {r.promised ? (
        <Line icon="info" color="text-muted">
          <Text variant="body-sm" color="text-body">
            {r.promised}
          </Text>
        </Line>
      ) : null}
      {r.onEdit ? (
        <View style={styles.start}>
          <Button size="sm" variant="secondary" onPress={r.onEdit}>
            {t('app.waitlist.reward.edit')}
          </Button>
        </View>
      ) : null}
    </Rows>
  );
}

/** Her welcome to each person who joins: what it says to them, and the flow that sends it. */
function WelcomePart({
  w,
  desk,
}: {
  w: NonNullable<WaitlistPartsProps['welcome']>;
  desk: boolean;
}) {
  const t = useT();
  return (
    <Rows desk={desk} title={t('app.waitlist.welcome.title')}>
      <Text variant="body-sm" color="text-body">
        {w.line}
      </Text>
      <View style={styles.start}>
        <Button size="sm" variant="secondary" onPress={w.onOpen}>
          {w.action}
        </Button>
      </View>
    </Rows>
  );
}

export function WaitlistParts({ w, desk = false }: { w: WaitlistPartsProps; desk?: boolean }) {
  const t = useT();
  return (
    <>
      {w.wait ? (
        <Line icon="pause" color="attention-ink">
          <Text weight="semibold" color="text-strong">
            {w.wait.title}
          </Text>
          <Text variant="body-sm" color="text-muted">
            {w.wait.body}
          </Text>
          {w.wait.action ? (
            <View style={styles.start}>
              <Button size="sm" variant="secondary" onPress={w.wait.action.onPress}>
                {w.wait.action.label}
              </Button>
            </View>
          ) : null}
        </Line>
      ) : null}
      {w.letIn ? (
        <Line icon="check" color="text-muted">
          <Text variant="body-sm" color="text-body">
            {w.letIn}
          </Text>
        </Line>
      ) : null}
      {w.line ? <WaitlistLine l={w.line} desk={desk} /> : null}
      {w.page ? (
        <PagePart p={w.page} preview={w.preview} desk={desk} />
      ) : w.preview ? (
        // Before it is on: the page she is about to open, as people will see it.
        <Rows desk={desk} title={t('app.waitlist.page.title')}>
          <WaitlistPreview v={w.preview} />
        </Rows>
      ) : null}
      {w.welcome ? <WelcomePart w={w.welcome} desk={desk} /> : null}
      <RewardPart r={w.reward} desk={desk} />
      {w.only ? (
        <Text variant="body-sm" color="text-muted">
          {w.only}
        </Text>
      ) : null}
      {w.rewardSheet ? <WaitlistReward s={w.rewardSheet} /> : null}
      {w.welcome?.sheet ? <WaitlistWelcome s={w.welcome.sheet} /> : null}
      {w.letSheet ? <WaitlistLetIn s={w.letSheet} /> : null}
    </>
  );
}

const styles = StyleSheet.create((theme) => ({
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: theme.space['space-3'] },
  text: { flex: 1, minWidth: 0, gap: theme.space['space-1'] },
  start: { alignItems: 'flex-start' },
  // A desk pane's rows take their own height: a column that grows would squeeze them.
  rows: { gap: theme.space['space-2'] },
  copy: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-2'] },
}));
