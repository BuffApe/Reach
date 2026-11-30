import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConsentGridShowcase } from '../../../../design/components/ConsentGrid.showcase.tsx';
import { ConsentGrid, type ConsentGridProps } from '../../../../design/components/ConsentGrid.tsx';
import { ProfileHeaderShowcase } from '../../../../design/components/ProfileHeader.showcase.tsx';
import {
  ProfileHeader,
  type ProfileHeaderProps,
  StageBadge,
} from '../../../../design/components/ProfileHeader.tsx';
import { ResultsShowcase } from '../../../../design/components/Results.showcase.tsx';
import { Results, type ResultsProps } from '../../../../design/components/Results.tsx';
import { TemplatePickerShowcase } from '../../../../design/components/TemplatePicker.showcase.tsx';
import {
  TemplatePicker,
  type TemplatePickerProps,
  VariableChip,
} from '../../../../design/components/TemplatePicker.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};
const tap = (words: string) => fireEvent.click(screen.getByText(words));

const profile: ProfileHeaderProps = {
  name: 'Dana Ortiz',
  stage: 'customer',
  stageLabel: 'Customer',
  email: 'dana@example.com',
  phone: '+1 415 555 0114',
  tags: ['beta user'],
  conversation: 'Sales line · Sam has this',
  actions: [
    { id: 'message', label: 'Message' },
    { id: 'note', label: 'Add a note' },
  ],
  onAction: noop,
};

describe('StageBadge', () => {
  it('says each stage with a word', () => {
    show(
      <>
        <StageBadge stage="lead" label="Lead" />
        <StageBadge stage="trial" label="Trial" />
        <StageBadge stage="atRisk" label="At risk" />
        <StageBadge stage="gone" label="Gone" />
      </>,
    );
    for (const text of ['Lead', 'Trial', 'At risk', 'Gone'])
      expect(screen.getByText(text)).toBeTruthy();
  });
});

describe('ProfileHeader', () => {
  it('shows who they are, where they are, how to reach them, and their conversation', () => {
    show(<ProfileHeader {...profile} />);
    for (const text of [
      'Dana Ortiz',
      'Customer',
      'dana@example.com',
      '+1 415 555 0114',
      'beta user',
      'Sales line · Sam has this',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it('runs a quick action', () => {
    const onAction = vi.fn();
    show(<ProfileHeader {...profile} onAction={onAction} />);
    tap('Add a note');
    expect(onAction).toHaveBeenCalledWith('note');
  });

  it('says there is no email', () => {
    show(<ProfileHeader {...profile} email={undefined} noEmailLabel="No email address" />);
    expect(screen.getByText('No email address')).toBeTruthy();
  });

  it('says they opted out, and cannot be messaged', () => {
    const onAction = vi.fn();
    show(<ProfileHeader {...profile} optedOut="Asked us to stop." onAction={onAction} />);
    expect(screen.getByText('Asked us to stop.')).toBeTruthy();
    tap('Message');
    expect(onAction).not.toHaveBeenCalled();
  });

  it('suggests a merge, and opens it', () => {
    const onMerge = vi.fn();
    show(
      <ProfileHeader
        {...profile}
        merge="P. Ortiz may be the same person."
        mergeLabel="Review"
        onMerge={onMerge}
      />,
    );
    tap('Review');
    expect(onMerge).toHaveBeenCalledOnce();
  });

  it('shows a long name in full', () => {
    const name = 'Dana Alexandra Ortiz-Fernández de la Vega';
    show(<ProfileHeader {...profile} name={name} />);
    expect(screen.getByText(name)).toBeTruthy();
  });
});

const grid: ConsentGridProps = {
  channels: [
    { id: 'email', label: 'Email' },
    { id: 'text', label: 'Texts' },
  ],
  rows: [
    {
      topic: 'news',
      label: 'Newsletter',
      cells: [
        { channel: 'Email', state: 'agreed', label: 'Agreed', source: 'Signup form, Oct 3' },
        { channel: 'Texts', state: 'unknown', label: "Hasn't answered" },
      ],
    },
    {
      topic: 'offers',
      label: 'Offers',
      cells: [
        { channel: 'Email', state: 'notAgreed', label: 'Said no' },
        { channel: 'Texts', state: 'stopped', label: 'Asked us to stop' },
      ],
    },
  ],
  askLabel: 'Ask',
  onAsk: noop,
};

describe('ConsentGrid', () => {
  it('shows a card per topic on a phone, with each answer and where it came from', () => {
    show(<ConsentGrid {...grid} />);
    for (const text of [
      'Newsletter',
      'Offers',
      'Agreed',
      'Said no',
      'Asked us to stop',
      'Signup form, Oct 3',
    ]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it('shows channels across and topics down on a computer', () => {
    show(<ConsentGrid {...grid} wide />);
    expect(screen.getByText('Email')).toBeTruthy();
    expect(screen.getByText('Texts')).toBeTruthy();
    expect(screen.getByText('Newsletter')).toBeTruthy();
  });

  it('offers Ask only where the answer is unknown, and says which', () => {
    const onAsk = vi.fn();
    show(<ConsentGrid {...grid} onAsk={onAsk} />);
    expect(screen.getAllByText('Ask')).toHaveLength(1);
    tap('Ask');
    expect(onAsk).toHaveBeenCalledWith('news', 'Texts');
  });
});

const results: ResultsProps = {
  figures: [
    { id: 'sent', label: 'Sent', value: '1,200' },
    { id: 'cost', label: 'Spent', value: '$31.04' },
  ],
  funnelTitle: 'From sent to answered',
  funnelAlt: 'A bar for each step.',
  funnel: [
    { id: 'sent', label: 'Sent', value: 1200, display: '1,200' },
    { id: 'opened', label: 'Opened', value: 612, display: '612' },
  ],
  daysTitle: 'Opens by day',
  daysAlt: 'A line of opens.',
  days: [
    { id: 'd1', label: 'Nov 9', value: 120, display: '120' },
    { id: 'd2', label: 'Nov 10', value: 340, display: '340' },
  ],
  view: 'chart',
  onView: noop,
  chartLabel: 'Chart',
  tableLabel: 'Table',
};

describe('Results', () => {
  it('shows the figures and both charts, each with a text alternative', () => {
    const rated = show(
      <Results
        {...results}
        figures={[{ id: 'opened', label: 'Opened', value: '612', rate: '51% opened' }]}
      />,
    );
    // Each figure's rate under its number (SEND-07).
    expect(screen.getByText('51% opened')).toBeTruthy();
    rated.unmount();
    show(<Results {...results} />);
    expect(screen.getAllByText('1,200').length).toBeGreaterThan(0);
    expect(screen.getByText('$31.04')).toBeTruthy();
    expect(screen.getByRole('img', { name: 'A bar for each step.' })).toBeTruthy();
    expect(screen.getByRole('img', { name: 'A line of opens.' })).toBeTruthy();
  });

  it('switches to the table of the same numbers', () => {
    const onView = vi.fn();
    const first = show(<Results {...results} onView={onView} />);
    tap('Table');
    expect(onView).toHaveBeenCalledWith('table');
    first.unmount();
    show(<Results {...results} view="table" />);
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Nov 10')).toBeTruthy();
    expect(screen.getByText('612')).toBeTruthy();
  });

  it('says nothing has been sent yet', () => {
    show(
      <Results figures={[]} empty={{ title: 'Nothing sent yet', body: 'Numbers show up here.' }} />,
    );
    expect(screen.getByText('Nothing sent yet')).toBeTruthy();
  });

  it('says numbers are partial, paused on bounces, or too small', () => {
    show(
      <Results
        {...results}
        partial="Opens are still coming in."
        paused={{ title: 'Paused: too many bounces', body: 'Check the list.' }}
        small="Too few to say much yet."
      />,
    );
    expect(screen.getByText('Opens are still coming in.')).toBeTruthy();
    expect(screen.getByText('Paused: too many bounces')).toBeTruthy();
    expect(screen.getByText('Too few to say much yet.')).toBeTruthy();
  });
});

const picker: TemplatePickerProps = {
  title: 'Start from a template',
  templates: [
    { id: 'welcome', label: 'Welcome', preview: 'Hi Dana, welcome.' },
    { id: 'shipped', label: 'Order shipped', preview: 'Your order is on its way.' },
  ],
  blankLabel: 'Start blank',
  selected: null,
  onSelect: noop,
  noneLabel: 'No templates for this yet.',
  previewLabel: 'Preview',
};

describe('TemplatePicker', () => {
  it('lists the templates and Start blank, and chooses one', () => {
    const onSelect = vi.fn();
    show(<TemplatePicker {...picker} onSelect={onSelect} />);
    expect(screen.getByText('Start blank')).toBeTruthy();
    tap('Welcome');
    expect(onSelect).toHaveBeenCalledWith('welcome');
  });

  it('goes back to blank', () => {
    const onSelect = vi.fn();
    show(<TemplatePicker {...picker} selected="welcome" onSelect={onSelect} />);
    tap('Start blank');
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('shows a line of what the chosen template says', () => {
    show(<TemplatePicker {...picker} selected="shipped" />);
    expect(screen.getByText('Your order is on its way.')).toBeTruthy();
  });

  it('says there are no templates, and still offers Start blank', () => {
    show(<TemplatePicker {...picker} templates={[]} />);
    expect(screen.getByText('No templates for this yet.')).toBeTruthy();
    expect(screen.getByText('Start blank')).toBeTruthy();
  });
});

describe('VariableChip', () => {
  const words = {
    emptyLabel: 'First name is empty. Held until filled.',
    unknownLabel: 'Unknown variable',
  };

  it('shows its name in the body, and the sample value in a preview', () => {
    const first = show(<VariableChip name="First name" state="filled" value="Dana" {...words} />);
    expect(screen.getByText('First name')).toBeTruthy();
    first.unmount();
    show(<VariableChip name="First name" state="filled" value="Dana" preview {...words} />);
    expect(screen.getByText('Dana')).toBeTruthy();
  });

  // One chip, its glyph inside it; what it means is read aloud, the sentence said once elsewhere.
  it('says it is empty and the send is held', () => {
    show(<VariableChip name="First name" state="empty" {...words} />);
    expect(screen.getByText('First name')).toBeTruthy();
    expect(
      screen.getByLabelText('First name: First name is empty. Held until filled.'),
    ).toBeTruthy();
  });

  it('says it is not a variable we know', () => {
    show(<VariableChip name="Plan" state="unknown" {...words} />);
    expect(screen.getByText('Plan')).toBeTruthy();
    expect(screen.getByLabelText('Plan: Unknown variable')).toBeTruthy();
  });
});

describe('the four showcases', () => {
  it('show every state, in English and in Spanish', () => {
    const all = (
      <>
        <ProfileHeaderShowcase />
        <ConsentGridShowcase />
        <ResultsShowcase />
        <TemplatePickerShowcase />
      </>
    );
    const first = show(all);
    expect(screen.getByText('A merge suggestion')).toBeTruthy();
    expect(screen.getByText('STOP on texts')).toBeTruthy();
    first.unmount();
    show(all, 'es');
    expect(screen.getByText('Una sugerencia de unir')).toBeTruthy();
    expect(screen.getByText('STOP en textos')).toBeTruthy();
  });
});
