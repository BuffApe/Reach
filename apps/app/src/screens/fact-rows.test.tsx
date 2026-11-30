// PC-05 (the UI/UX audit, 26 November): Card's head and its dense and flush shapes, FactRows, the
// person page's head (ProfileHeader size="page"), quiet buttons on a card, and the calm EmptyState.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { Text } from 'react-native';
import { describe, expect, it, vi } from 'vitest';
import { CardShowcase } from '../../../../design/components/Card.showcase.tsx';
import { Card } from '../../../../design/components/Card.tsx';
import { EmptyState } from '../../../../design/components/EmptyState.tsx';
import { FactRowsShowcase } from '../../../../design/components/FactRows.showcase.tsx';
import { FactRows } from '../../../../design/components/FactRows.tsx';
import { ProfileHeader } from '../../../../design/components/ProfileHeader.tsx';
import { Quiet } from '../../../../design/person/Quiet.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { PersonView } from './PersonView.tsx';

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

/** The drawn font size, in px, of the element whose text is `words` (the test theme's scale). */
const size = (words: string) =>
  Number.parseFloat(getComputedStyle(screen.getByText(words)).fontSize);

describe('Card (PC-05)', () => {
  it('heads with its title at body-lg over a label-sized quiet word, and a link that presses', () => {
    const onMeta = vi.fn();
    show(
      <Card title="Need you" meta="See all" onMeta={onMeta}>
        <Text>Priya</Text>
      </Card>,
    );
    expect(size('Need you')).toBeGreaterThan(size('See all'));
    fireEvent.click(screen.getByRole('link'));
    expect(onMeta).toHaveBeenCalled();
  });

  it('keeps a quiet word that does not press, dense tiles, and flush rows with no head', () => {
    show(
      <>
        <Card title="Update to send" meta="Product updates">
          <Text>The export</Text>
        </Card>
        <Card dense>
          <Text>3</Text>
        </Card>
        <Card flush>
          <Text>First row</Text>
        </Card>
      </>,
    );
    expect(size('Update to send')).toBeGreaterThan(size('Product updates'));
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('3')).toBeTruthy();
    expect(screen.getByText('First row')).toBeTruthy();
  });

  it('leads its title with a mark in place of the glyph', () => {
    show(
      <Card icon="log-out" lead={<Text>O</Text>} title="No longer on Lumen Notes">
        <Text>Reach opened Okafor Studio.</Text>
      </Card>,
    );
    expect(screen.getByText('O')).toBeTruthy();
  });

  it('shows its states, with a dense tile and a flush list', () => {
    show(<CardShowcase />);
    expect(screen.getByText('Dense: a figure tile')).toBeTruthy();
    expect(screen.getByText('Flush with no head: rows from the top')).toBeTruthy();
  });
});

describe('FactRows', () => {
  it('says each fact as a muted label and its value, with where it came from', () => {
    show(
      <FactRows
        facts={[
          { id: 'zone', label: 'Time zone', value: 'Pacific Time', help: 'From your file' },
          { id: 'from', label: 'Came from', value: 'beta-users.csv' },
        ]}
      />,
    );
    expect(size('Pacific Time')).toBeGreaterThan(size('Time zone'));
    expect(screen.getByText('From your file')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('presses a row that opens something, and draws values at body-sm on a computer', () => {
    const onPress = vi.fn();
    show(
      <>
        <FactRows desk facts={[{ id: 'for', label: 'Used for', value: 'Sales', onPress }]} />
        <FactRows facts={[{ id: 'can', label: 'Can', value: 'Calls and texts' }]} />
      </>,
    );
    expect(size('Sales')).toBeLessThan(size('Calls and texts'));
    const row = screen.getByRole('button', { name: 'Used for, Sales' });
    fireEvent.mouseOver(row);
    fireEvent.click(row);
    expect(onPress).toHaveBeenCalled();
  });

  it('puts counts at the end, with the help under the label', () => {
    show(
      <FactRows
        ends
        facts={[
          { id: 'rows', label: 'Rows in your file', value: '260', tabular: true },
          { id: 'merged', label: 'Duplicates merged', value: '2', help: 'Twice becomes one.' },
        ]}
      />,
    );
    expect(screen.getByText('260')).toBeTruthy();
    expect(screen.getByText('Twice becomes one.')).toBeTruthy();
  });

  it('shows its states in English and Spanish', () => {
    const { unmount } = show(<FactRowsShowcase />);
    expect(screen.getByText('Fact rows')).toBeTruthy();
    expect(screen.getAllByText('Came from').length).toBeGreaterThan(0);
    unmount();
    show(<FactRowsShowcase />, 'es');
    expect(screen.getByText('Filas de datos')).toBeTruthy();
  });
});

describe('ProfileHeader size="page"', () => {
  it('leads with the name at heading-3, the kind at body and the address muted', () => {
    const onAction = vi.fn();
    show(
      <ProfileHeader
        size="page"
        name="Priya Nair"
        kind="Investor"
        org="Harbor Lane Capital"
        email="priya@example.com"
        actions={[{ id: 'email', label: 'Email', icon: 'mail' }]}
        onAction={onAction}
        optedOut="Asked us to stop."
      />,
    );
    expect(size('Priya Nair')).toBeGreaterThan(size('Investor · Harbor Lane Capital'));
    expect(size('Investor · Harbor Lane Capital')).toBeGreaterThan(size('priya@example.com'));
    expect(screen.getByText('Asked us to stop.')).toBeTruthy();
    fireEvent.click(screen.getByText('Email'));
    expect(onAction).toHaveBeenCalledWith('email');
    expect(size('Email')).toBe(size('priya@example.com'));
  });

  it('takes its own kind line, and keeps the pane’s small buttons when it is not on a card', () => {
    show(
      <ProfileHeader
        size="page"
        card={false}
        name="Lena Haugen"
        kindLine={<Text>New · beta user</Text>}
        email="lena@example.com"
        actions={[{ id: 'note', label: 'Note' }]}
      />,
    );
    expect(screen.getByText('New · beta user')).toBeTruthy();
    expect(size('Note')).toBeLessThan(size('lena@example.com'));
  });
});

describe('A person’s page head', () => {
  it('emails and notes from the quiet buttons under the name, and says About as facts', () => {
    const onEmail = vi.fn();
    const onNote = vi.fn();
    show(
      <PersonView
        name="Priya Nair"
        email="priya@example.com"
        tags={['beta user']}
        origin="Brought in from beta-users.csv"
        zone="Pacific Time"
        zoneFrom="From your file"
        consent={[]}
        onEmail={onEmail}
        onNote={onNote}
        onMerge={vi.fn()}
        onUndoMerge={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByText('Email'));
    fireEvent.click(screen.getByText('Note'));
    expect(onEmail).toHaveBeenCalledOnce();
    expect(onNote).toHaveBeenCalledOnce();
    expect(screen.getByText('Came from')).toBeTruthy();
    expect(screen.getByText('From your file')).toBeTruthy();
  });
});

describe('Quiet and EmptyState', () => {
  it('reads at body-sm on a card and at caption in the panel, and holds a disabled one', () => {
    show(
      <>
        <Quiet card icon="mail" label="Email" />
        <Quiet icon="pencil" label="Note" disabled />
      </>,
    );
    expect(size('Email')).toBeGreaterThan(size('Note'));
  });

  it('says what is missing and offers the one thing to do', () => {
    const onAction = vi.fn();
    show(
      <EmptyState
        icon="users"
        title="No one is here yet"
        body="Bring in the people you talk to."
        actionLabel="Bring in people"
        onAction={onAction}
      />,
    );
    fireEvent.click(screen.getByText('Bring in people'));
    expect(onAction).toHaveBeenCalled();
  });
});
