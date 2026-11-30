import { useT } from '@buffcore/i18n/react';
import { Button, Text } from '@buffcore/ui';
import { View } from 'react-native';
import { StyleSheet } from 'react-native-unistyles';
import { ListDetail, PaneHead } from '../../../../design/components/ListDetail.tsx';
import type { VariableState } from '../../../../design/components/TemplatePicker.tsx';
import type { EmailPreviewProps } from './EmailPreview.tsx';
import { type Load, PageFrame } from './PageFrame.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { useSize } from './size.tsx';
import { TemplateBody } from './TemplateBody.tsx';
import { type TemplateListProps, TemplatesPane } from './TemplateList.tsx';

export interface TemplateVariable {
  name: string;
  state: VariableState;
  /** What the sample person fills it with. */
  value: string;
  /** Where its value comes from, in words: the person, the event or her site profile. */
  source?: string;
}

export interface TemplateVersion {
  n: number;
  /** When it was saved, formatted with `Intl`. */
  at: string;
  current: boolean;
}

/** What a transactional template says about itself: who gets it and when, her product, and the cost. */
export interface TemplateFacts {
  who: string;
  /** Whether her product is connected, and when it last told us something. */
  link: string;
  connected: boolean;
  cost: string;
}

export interface TemplateViewProps {
  name: string;
  /** A template she added herself can be renamed, and picks what it is for and where it goes from. */
  onName?: (text: string) => void;
  purposes?: readonly { id: string; label: string }[];
  purpose?: string;
  onPurpose?: (id: string) => void;
  /** The addresses she can pick from, when no flow decides the line. */
  lines?: readonly { id: string; label: string }[];
  onLine?: (id: string) => void;
  /** Its first save: "Save", not "Save as a new version". */
  firstSave?: boolean;
  subject: string;
  body: string;
  variables: readonly TemplateVariable[];
  /** The line it sends from. */
  line: string;
  /** Only a template her product starts has these. */
  facts?: TemplateFacts;
  /** Which flows use it, in words. */
  usedBy: string;
  /** The email as it arrives: its layout, signature and footer. */
  email: Omit<EmailPreviewProps, 'body' | 'subject' | 'from'>;
  /** What a variable with no value does to real people, in words; empty when none is empty. */
  heldText?: string;
  /** The word to use for an empty value; only offered when a variable can be empty. */
  fallback?: string;
  onFallback?: (text: string) => void;
  /** What saving changes, in one caption under Save (SEND-15): live for which flows, and the way back. */
  saveNote: string;
  /** She just saved this version, and the one she can go back to. */
  saved?: { n: number; back?: number };
  versions: readonly TemplateVersion[];
  /** The subject as it arrives, filled with sample data; the preview always leads (SEND-15). */
  previewSubject: string;
  /** Her address, where the test goes. */
  me: string;
  tested: boolean;
  /** Her words differ from the version in use. */
  changed: boolean;
  load?: Load;
  offline?: boolean;
  onBack: () => void;
  onRetry?: () => void;
  onSubject: (text: string) => void;
  onBody: (text: string) => void;
  onTest: () => void;
  onUse: (n: number) => void;
  onSave: () => void;
  /** On a tablet or a computer, the templates beside it (SEND-13); the open one is marked. */
  list?: TemplateListProps;
}

/** Save, which the words must have changed for, and an unknown variable blocks. */
function Save({ p }: { p: TemplateViewProps }) {
  const t = useT();
  const held = p.variables.find((v) => v.state !== 'filled');
  return (
    <Button
      size="lg"
      disabled={p.offline || !p.changed || held?.state === 'unknown'}
      onPress={p.onSave}
    >
      {t(p.firstSave ? 'app.tpl.save.first' : 'app.tpl.save')}
    </Button>
  );
}

/** What saving does, in one muted caption. */
function SaveNote({ p }: { p: TemplateViewProps }) {
  return (
    <Text variant="body-sm" color="text-muted">
      {p.saveNote}
    </Text>
  );
}

/**
 * One template (C-069, `/flows/templates/[id]`): the email as it arrives leads, then her words to
 * edit, a test to herself, how it works, and the versions she can go back to. A transactional one
 * says who gets it, when, whether her product is connected, and what it costs. What saving does is
 * one caption by Save. On a tablet or a computer it is the desk's detail (SEND-13), beside the
 * templates, with Save at the end of its column and the caption under it.
 */
export function TemplateView(p: TemplateViewProps) {
  const size = useSize();
  if (size !== 'phone' && p.list) {
    return (
      <ListDetail
        size={size}
        list={<TemplatesPane p={p.list} />}
        detail={
          <PaneBody
            padded
            head={<PaneHead title={p.name} />}
            title={p.name}
            load={p.load}
            offline={p.offline}
            onRetry={p.onRetry}
          >
            <TemplateBody p={p} desk />
            <View style={styles.end}>
              <Save p={p} />
              <View style={styles.note}>
                <SaveNote p={p} />
              </View>
            </View>
          </PaneBody>
        }
        hint=""
      />
    );
  }
  return (
    <PageFrame
      title={p.name}
      intro={p.facts?.who}
      onBack={p.onBack}
      load={p.load}
      offline={p.offline}
      onRetry={p.onRetry}
      primary={<Save p={p} />}
    >
      <TemplateBody p={p} />
      <SaveNote p={p} />
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /** On a tablet or a computer, Save ends the column, its caption under it (SEND-13). */
  end: { alignItems: 'flex-end', gap: theme.space['space-2'] },
  /** Save keeps its words on one line; the caption under it wraps within its end of the column. */
  note: { maxWidth: '60%' },
}));
