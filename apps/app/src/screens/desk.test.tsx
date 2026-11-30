import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ConversationRowShowcase } from '../../../../design/components/ConversationRow.showcase.tsx';
import { ConversationRow } from '../../../../design/components/ConversationRow.tsx';
import { FaceShowcase } from '../../../../design/components/Face.showcase.tsx';
import { Face, faceSet, hueOf, initialsOf } from '../../../../design/components/Face.tsx';
import { ListDetailShowcase } from '../../../../design/components/ListDetail.showcase.tsx';
import { ListDetail } from '../../../../design/components/ListDetail.tsx';
import { ProfileHeader } from '../../../../design/components/ProfileHeader.tsx';
import { SideRailShowcase } from '../../../../design/components/SideRail.showcase.tsx';
import { SideRail } from '../../../../design/components/SideRail.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

const noop = () => {};
const sam = { name: 'Sam Okafor', hue: 205, team: true };

describe('Face', () => {
  it('picks the set nearest the hue, round the wheel', () => {
    expect(faceSet(32)).toBe(2);
    expect(faceSet(205)).toBe(6);
    expect(faceSet(280)).toBe(7);
    expect(faceSet(355)).toBe(1);
    expect(faceSet(-30)).toBe(8);
  });

  it('draws the same hue from the same name', () => {
    expect(hueOf('Dana Ortiz')).toBe(hueOf('Dana Ortiz'));
    expect(hueOf('Dana Ortiz')).toBeGreaterThanOrEqual(0);
    expect(hueOf('Dana Ortiz')).toBeLessThan(360);
  });

  it('takes the first letters of the first and last words', () => {
    expect(initialsOf('Priya Nair')).toBe('PN');
    expect(initialsOf('Dana Alexandra Ortiz')).toBe('DO');
    expect(initialsOf('maya@')).toBe('M');
    expect(initialsOf('')).toBe('');
  });

  it('shows two letters, one at 20 px, and says whose face it is', () => {
    const first = show(<Face name="Priya Nair" size={32} />);
    expect(screen.getByText('PN')).toBeTruthy();
    expect(screen.getByLabelText('Priya Nair')).toBeTruthy();
    first.unmount();
    show(<Face {...sam} size={20} presence badge={{ name: 'Maya Torres' }} />);
    expect(screen.getByText('S')).toBeTruthy();
    expect(screen.getByText('M')).toBeTruthy();
  });

  it('shows a photo in place of the initials', () => {
    show(<Face name="Priya Nair" photo="https://example.com/priya.png" />);
    expect(screen.queryByText('PN')).toBeNull();
  });

  it('marks its initials as data, never words to translate', () => {
    show(<Face name="Priya Nair" />);
    expect(screen.getByText('PN').closest('[translate="no"]')).toBe(
      screen.getByLabelText('Priya Nair'),
    );
  });
});

describe('ConversationRow', () => {
  const row = {
    name: 'Dana Ortiz',
    subject: 'CSV export is missing my tags',
    snippet: 'The tags column is still empty.',
    time: '7:48 AM',
  };

  it('shows who, what, the last line and when, and opens on a tap', () => {
    const onPress = vi.fn();
    show(<ConversationRow {...row} unread divider onPress={onPress} />);
    for (const text of [row.name, row.subject, row.snippet, row.time]) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    fireEvent.click(screen.getByText(row.name));
    expect(onPress).toHaveBeenCalledOnce();
  });

  it('says who is replying in place of the last line, with the holder at the end', () => {
    show(<ConversationRow {...row} replying="Sam is replying" holder={sam} selected />);
    expect(screen.getByText('Sam is replying')).toBeTruthy();
    expect(screen.queryByText(row.snippet)).toBeNull();
    expect(screen.getByLabelText('Sam Okafor')).toBeTruthy();
  });

  it('says their kind before the last line, and lets who is replying or a lead take its place', () => {
    const first = show(<ConversationRow {...row} kind="Partner" onPress={noop} />);
    expect(screen.getByText('Partner')).toBeTruthy();
    expect(screen.getByText('·')).toBeTruthy();
    first.unmount();
    const replying = show(<ConversationRow {...row} kind="Partner" replying="Sam is replying" />);
    expect(screen.queryByText(/Partner/)).toBeNull();
    replying.unmount();
    show(<ConversationRow {...row} kind="Partner" lead="Sam mentioned you:" onPress={noop} />);
    expect(screen.queryByText(/^Partner/)).toBeNull();
    expect(screen.getByText('Sam mentioned you:')).toBeTruthy();
    expect(screen.getByLabelText(/Dana Ortiz\. Partner\./)).toBeTruthy();
  });

  it('puts the subject on line two on a phone, and the snippet only when there is none', () => {
    const first = show(<ConversationRow {...row} density="phone" onPress={noop} />);
    expect(screen.getByText(row.subject)).toBeTruthy();
    expect(screen.queryByText(row.snippet)).toBeNull();
    first.unmount();
    const { subject: _, ...text } = row;
    show(<ConversationRow {...text} channel="text" density="phone" onPress={noop} />);
    expect(screen.getByText(row.snippet)).toBeTruthy();
  });

  it('draws a lead as a quiet glyph line: a mention’s @, a reminder’s bell (SYS-17)', () => {
    const first = show(
      <ConversationRow {...row} lead="Sam mentioned you:" leadGlyph="@" density="phone" />,
    );
    expect(screen.getByText('@')).toBeTruthy();
    expect(screen.getByText('Sam mentioned you:')).toBeTruthy();
    // A lead is followed by the words it introduces, not the subject.
    expect(screen.getByText(row.snippet)).toBeTruthy();
    expect(screen.queryByText(row.subject)).toBeNull();
    first.unmount();
    show(<ConversationRow {...row} lead="No reply since Monday." leadGlyph="bell" />);
    expect(screen.getByText('No reply since Monday.')).toBeTruthy();
    expect(screen.queryByText('@')).toBeNull();
  });

  it('gives its face’s place to the list’s checkbox when told', () => {
    const first = show(<ConversationRow {...row} holder={sam} />);
    expect(screen.getByLabelText('Dana Ortiz')).toBeTruthy();
    first.unmount();
    show(<ConversationRow {...row} holder={sam} faceHidden />);
    expect(screen.queryByLabelText('Dana Ortiz')).toBeNull();
    expect(screen.getByLabelText('Sam Okafor')).toBeTruthy();
  });
});

describe('SideRail', () => {
  const groups = [
    {
      key: 'views',
      items: [{ key: 'for-me', icon: 'user' as const, label: 'For me', count: '4' }],
    },
    { key: 'addresses', head: 'Addresses', items: [{ key: 'sam', face: sam, label: 'sam@' }] },
  ];

  it('shows the business, search, the views with counts, the team and the balance', () => {
    const onSelect = vi.fn();
    const onSearch = vi.fn();
    show(
      <SideRail
        business="Lumen Notes"
        searchLabel="Search"
        onSearch={onSearch}
        newLabel="New email"
        groups={groups}
        current="for-me"
        onSelect={onSelect}
        teamHead="Team"
        team={[{ key: 'sam', ...sam, name: 'Sam', status: 'Replying to Dana', replying: true }]}
        balanceLabel="Balance"
        balance="$18.40"
      />,
    );
    for (const text of ['Lumen Notes', 'Addresses', '4', 'Team', 'Replying to Dana', '$18.40']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    fireEvent.click(screen.getByText('sam@'));
    expect(onSelect).toHaveBeenCalledWith('sam');
    fireEvent.click(screen.getByText('Search'));
    expect(onSearch).toHaveBeenCalledOnce();
  });

  it('gives the chip to the open view alone; its section is ink, not a second chip (SYS-11)', () => {
    const onSelect = vi.fn();
    const sections = { key: 'sections', items: [{ key: 'inbox', label: 'Inbox' }] };
    show(
      <SideRail
        business="Lumen Notes"
        groups={[sections, ...groups]}
        current="for-me"
        section="inbox"
        onSelect={onSelect}
      />,
    );
    expect(screen.getByText('For me')).toBeTruthy();
    fireEvent.click(screen.getByText('Inbox'));
    expect(onSelect).toHaveBeenCalledWith('inbox');
  });

  it('keeps only the glyphs and words on a tablet', () => {
    show(<SideRail business="Lumen Notes" groups={groups} current="for-me" width="compact" />);
    expect(screen.getByText('For me')).toBeTruthy();
    expect(screen.queryByText('Addresses')).toBeNull();
    expect(screen.queryByText('Lumen Notes')).toBeNull();
  });
});

describe('ListDetail', () => {
  const panes = {
    list: <span>the list</span>,
    detail: <span>the thread</span>,
    person: <span>the person</span>,
    views: <span>the views</span>,
    hint: 'Pick a conversation.',
  };

  it('is the whole desk on a computer', () => {
    show(<ListDetail size="desktop" {...panes} />);
    for (const text of ['the views', 'the list', 'the thread', 'the person']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it('drops the person on a tablet, and shows the hint until something is open', () => {
    const first = show(<ListDetail size="tablet" {...panes} />);
    expect(screen.queryByText('the person')).toBeNull();
    first.unmount();
    show(<ListDetail size="desktop" {...panes} detail={undefined} />);
    expect(screen.getByText('Pick a conversation.')).toBeTruthy();
    expect(screen.queryByText('the person')).toBeNull();
  });
});

describe('ProfileHeader in the person panel', () => {
  it('shows what they are, the facts, and a quiet more', () => {
    const onAction = vi.fn();
    show(
      <ProfileHeader
        name="Priya Nair"
        kind="Investor"
        org="Harbor Lane Capital"
        since="Talking since June"
        moreLabel="More"
        onAction={onAction}
        factsHead="About"
        facts={[{ label: 'Last call', value: 'Oct 30 · 25 min' }]}
      />,
    );
    for (const text of ['Investor · Harbor Lane Capital', 'Talking since June', 'About']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
    expect(screen.getByText('Oct 30 · 25 min')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('More'));
    expect(onAction).toHaveBeenCalledWith('more');
  });
});

describe('the desk showcases', () => {
  it('show every state, in English and in Spanish', () => {
    const all = (
      <>
        <FaceShowcase />
        <ConversationRowShowcase />
        <SideRailShowcase />
        <ListDetailShowcase />
      </>
    );
    const first = show(all);
    expect(screen.getByText('The eight hues, outside the team and in it')).toBeTruthy();
    expect(screen.getAllByText('Sam is replying').length).toBeGreaterThan(0);
    first.unmount();
    show(all, 'es');
    expect(screen.getByText('Computadora: la columna de vistas')).toBeTruthy();
    expect(screen.getAllByText('Sam está respondiendo').length).toBeGreaterThan(0);
  });
});
