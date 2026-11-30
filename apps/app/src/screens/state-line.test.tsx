// One state line in place of tinted boxes (polish PC-03): its tones, its quiet next step, the rows
// that stand in while a page loads, the offline line, and a check that waits on someone else.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { wordOf, worst } from '../../../../design/components/GateRow.tsx';
import { StateLineShowcase } from '../../../../design/components/StateLine.showcase.tsx';
import { StateLine, StateRows } from '../../../../design/components/StateLine.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { CardChecks } from './CardChecks.tsx';
import { LoadState } from './LoadState.tsx';
import { NetBanner, NetLine } from './NetBanner.tsx';
import { PaneBody } from './PeopleSection.tsx';
import { SizeProvider } from './size.tsx';

function show(ui: ReactNode) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

describe('StateLine', () => {
  it('says what happened and offers its next step as a quiet button', () => {
    const retry = vi.fn();
    show(
      <StateLine
        tone="error"
        title="That didn't load"
        body="Nothing changed."
        action={{ label: 'Try again', onPress: retry }}
      />,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText('Nothing changed.')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(retry).toHaveBeenCalledOnce();
  });

  it('is a plain line for the other tones, offline with its own glyph', () => {
    const offline = show(<StateLine tone="offline" title="You're offline" />);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(offline.container.querySelector('svg')).toBeTruthy();
    offline.unmount();
    show(<StateLine tone="done" icon="check" title="Saved" body="hello@lumen" oneLine />);
    expect(screen.getByText('hello@lumen')).toBeTruthy();
  });

  it('shows every tone and the loading rows in its showcase', () => {
    show(<StateLineShowcase />);
    expect(screen.getByText('StateLine')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: en['app.load.title'] })).toBeTruthy();
  });

  it('stands in for the content with rows, in a card or bare', () => {
    const bare = show(<StateRows label="One moment" />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    bare.unmount();
    show(<StateRows card label="One moment" />);
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
  });
});

describe('LoadState', () => {
  it('draws rows while it loads, and a line with Try again when it failed', () => {
    const loading = show(<LoadState load="loading" />);
    expect(screen.getByRole('progressbar', { name: en['app.load.title'] })).toBeTruthy();
    loading.unmount();
    const retry = vi.fn();
    show(<LoadState load="error" onRetry={retry} />);
    expect(screen.getByText(en['app.load.error.title'])).toBeTruthy();
    expect(screen.queryByText(/nothing was charged/i)).toBeNull();
    fireEvent.click(screen.getByText(en['app.load.retry']));
    expect(retry).toHaveBeenCalledOnce();
  });
});

describe('NetBanner', () => {
  it('says nothing online, and one line offline, in the page or in the frame’s slot', () => {
    const online = show(
      <>
        <NetLine />
        <NetBanner />
      </>,
    );
    expect(screen.queryByText(en['app.net.offline.title'])).toBeNull();
    online.unmount();
    show(
      <>
        <NetLine offline />
        <NetBanner offline />
      </>,
    );
    expect(screen.getAllByText(en['app.net.offline.title'])).toHaveLength(2);
  });
});

describe('a desk pane', () => {
  it('says it is offline and loading in the pane, with no card of its own', () => {
    show(
      <SizeProvider size="desktop">
        <PaneBody title="Priya Nair" padded offline load="loading">
          <p>her page</p>
        </PaneBody>
      </SizeProvider>,
    );
    expect(screen.getByText(en['app.net.offline.title'])).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: en['app.load.title'] })).toBeTruthy();
    expect(screen.queryByText('her page')).toBeNull();
  });
});

describe('a check that waits', () => {
  const check = (id: string, status: 'pass' | 'warning' | 'held' | 'blocked') => ({
    id,
    label: id,
    status,
  });
  const words = { clear: 'All pass', warning: 'Check this first', blocked: 'Fix this to send' };

  it('ranks after a block and before a warning', () => {
    expect(worst([check('a', 'warning'), check('b', 'held')])).toBe('held');
    expect(worst([check('a', 'held'), check('b', 'blocked')])).toBe('blocked');
    expect(worst([check('a', 'pass')])).toBe('pass');
  });

  it('says what it waits for, or else that it can’t go yet', () => {
    expect(wordOf({ ...words, held: 'Waits for Reach’s team' }, 'held')).toBe(
      'Waits for Reach’s team',
    );
    expect(wordOf(words, 'held')).toBe('Fix this to send');
    expect(wordOf(words, 'warning')).toBe('Check this first');
    expect(wordOf(words, 'pass')).toBe('All pass');
  });

  it('heads the card’s checks with the wait, never a red fix', () => {
    show(
      <CardChecks
        checks={[check('Quiet hours', 'pass'), check('Sending is paused', 'held')]}
        words={{ ...words, held: 'Waits until you resume' }}
      />,
    );
    expect(screen.getByText('Waits until you resume')).toBeTruthy();
    expect(screen.queryByText('Fix this to send')).toBeNull();
  });
});
