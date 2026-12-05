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
import type { LastSentCard, TemplateSend } from './TemplateSend.tsx';

export interface TemplateVariable {
  name: string;
  state: VariableState;
  /** What the sample person fills it with. */
  value: string;
  /** Where its value comes from, in words: the person, the event or her site profile. */
  source?: string;
  /** What it says when it has no value (C-135): its own fallback; empty, a send waits. */
  fallback?: string;
}

/** What the picker offers in one group (C-135): each name with an example value. */
export interface VariableGroup {
  /**
   * The person's fields, what her product sent, her business, or what the start of the flow that
   * sends it brings (C-136: a payment's plan, a waitlist place), headed by that start's own words.
   */
  id: 'person' | 'product' | 'business' | 'start';
  label?: string;
  /**
   * One muted line under its head (C-135): what starts the email doesn't send these, so an email
   * that uses one would wait.
   */
  note?: string;
  items: readonly { name: string; example: string }[];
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
  /** The body opens as the field she writes in, words and all; left out, it reads as words. */
  writing?: boolean;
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
  /**
   * Its title when a real email waits now ("That email waits", C-135); left out, it says what a
   * send would do.
   */
  heldTitle?: string;
  /** The word to use for an empty value; only offered when a variable can be empty. */
  fallback?: string;
  onFallback?: (text: string) => void;
  /**
   * Each variable keeps its own fallback (C-135), typed in its row of the Variables card; with it,
   * the one word above is not offered.
   */
  onVariableFallback?: (name: string, text: string) => void;
  /** The variables she can add, each with an example: the person, her product, her business. */
  picker?: readonly VariableGroup[];
  /** The picker opens at once (a scene shows it open). */
  picking?: boolean;
  /** Adds `{name}` to her words. */
  onInsert?: (name: string) => void;
  /** Whose event the preview's values come from, in one muted line under it (C-135). */
  previewFrom?: string;
  /** Send from your product (C-137): its call on a transactional template, else why not. */
  send?: TemplateSend;
  /** How many it sent from each place, her product's included (C-137). */
  lastSent?: LastSentCard;
  onCopy?: (text: string) => void;
  /** Makes a new key, once she said yes, so the call carries it whole (C-137). */
  onNewKey?: () => void;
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
 * templates, with Save at the end of its column and the caption at its start.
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
            head={<PaneHead title={p.name} detail />}
            title={p.name}
            load={p.load}
            offline={p.offline}
            onRetry={p.onRetry}
          >
            <TemplateBody p={p} desk />
            <View style={styles.end}>
              <View style={styles.note}>
                <SaveNote p={p} />
              </View>
              <Save p={p} />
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
      writing
    >
      <TemplateBody p={p} />
      <SaveNote p={p} />
    </PageFrame>
  );
}

const styles = StyleSheet.create((theme) => ({
  /**
   * On a tablet or a computer, Save ends the column and what saving does sits at its start, as a
   * page's foot puts its quiet part first (SEND-13; C-145, so the caption never hangs ragged under it).
   */
  end: { flexDirection: 'row', alignItems: 'center', gap: theme.space['space-4'] },
  /** The caption takes the room Save leaves, wrapping from the column's start. */
  note: { flex: 1, minWidth: 0 },
}));
