// The frame every section, pushed and task screen shares (polish PC-04): one back, one title size,
// Close at a task's start, and a screen that names itself while it loads or failed.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Back } from '../../../../design/parts/Back.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { PageBar } from './PageBar.tsx';
import { PageFrame } from './PageFrame.tsx';
import { type Size, SizeProvider } from './size.tsx';
import { TaskTabs } from './task-tabs.tsx';

function show(ui: ReactNode, size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const back = () => {};
const press = (name: string) => fireEvent.click(screen.getByRole('button', { name }));

describe('PageFrame', () => {
  it('names a pushed screen while it loads, in place of its content', () => {
    show(
      <PageFrame title="Topics" onBack={back} load="loading">
        <p>the list</p>
      </PageFrame>,
    );
    expect(screen.getByText('Topics')).toBeTruthy();
    expect(screen.getByRole('progressbar', { name: en['app.load.title'] })).toBeTruthy();
    expect(screen.queryByText('the list')).toBeNull();
  });

  it('names a pushed screen that failed, with a retry', () => {
    show(
      <PageFrame title="Team" onBack={back} load="error" onRetry={back}>
        <p>the team</p>
      </PageFrame>,
    );
    expect(screen.getByText('Team')).toBeTruthy();
    expect(screen.getByText(en['app.load.retry'])).toBeTruthy();
    // A read charges nothing, so it never says so.
    expect(screen.queryByText(/nothing was charged/i)).toBeNull();
  });

  it('says it is offline in the page, above its heading and content', () => {
    show(
      <PageFrame title="Topics" onBack={back} offline>
        <p>the list</p>
      </PageFrame>,
    );
    const offline = screen.getByText(en['app.net.offline.title']);
    const title = screen.getByText('Topics');
    expect(offline.compareDocumentPosition(title) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText('the list')).toBeTruthy();
  });

  it('draws a pushed screen its title once, with back at the start and its line under it', () => {
    const onBack = vi.fn();
    show(
      <PageFrame title="Topics" intro="What people can choose." onBack={onBack}>
        <p>the list</p>
      </PageFrame>,
    );
    expect(screen.getAllByText('Topics')).toHaveLength(1);
    expect(screen.getByText('What people can choose.')).toBeTruthy();
    press(en['app.back']);
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('says more in the heading when it has more to say, and leaves a head of its own alone', () => {
    const said = show(
      <PageFrame title="Your business" heading="Lumen Notes" onBack={back}>
        <p>the line</p>
      </PageFrame>,
    );
    expect(screen.getByText('Lumen Notes')).toBeTruthy();
    expect(screen.queryByText('Your business')).toBeNull();
    said.unmount();
    // A person's page draws its own profile: no heading until it loads, when it names itself.
    const own = show(
      <PageFrame title="Priya Nair" heading={null} onBack={back}>
        <p>her profile</p>
      </PageFrame>,
    );
    expect(screen.queryByText('Priya Nair')).toBeNull();
    own.unmount();
    show(
      <PageFrame title="Priya Nair" heading={null} onBack={back} load="loading">
        <p>her profile</p>
      </PageFrame>,
    );
    expect(screen.getByText('Priya Nair')).toBeTruthy();
  });

  it('puts a list’s name, its count and one action in the bar, with back to its section', () => {
    const onBack = vi.fn();
    show(
      <PageFrame
        title="For me"
        inBar
        count="12"
        barEnd={<button type="button">Kind</button>}
        onBack={onBack}
        backTo="Inbox"
      >
        <p>the rows</p>
      </PageFrame>,
    );
    expect(screen.getAllByText('For me')).toHaveLength(1);
    expect(screen.getByText('12')).toBeTruthy();
    expect(screen.getByText('Kind')).toBeTruthy();
    press(en['app.backTo'].replace('{place}', 'Inbox'));
    expect(onBack).toHaveBeenCalledOnce();
  });

  it('gives a top screen its one large title and no bar', () => {
    show(
      <PageFrame title="People" top load="loading">
        <p>everyone</p>
      </PageFrame>,
    );
    expect(screen.getAllByText('People')).toHaveLength(1);
    expect(screen.queryByRole('button', { name: en['app.back'] })).toBeNull();
  });

  it('opens a task with Close at the start, its name in the bar, and its step back in the foot', () => {
    const onClose = vi.fn();
    const onBack = vi.fn();
    show(
      <PageFrame
        title="Bring in people"
        heading="258 people are ready to come in"
        onClose={onClose}
        onBack={onBack}
        primary={<button type="button">Bring them in</button>}
      >
        <p>the rows</p>
      </PageFrame>,
    );
    expect(screen.getByText('Bring in people')).toBeTruthy();
    expect(screen.getByText('258 people are ready to come in')).toBeTruthy();
    // One way out in the bar: Close. The step back is a word in the foot.
    const buttons = screen
      .getAllByRole('button')
      .map((b) => b.getAttribute('aria-label') ?? b.textContent);
    expect(buttons[0]).toBe(en['app.close']);
    press(en['app.back']);
    expect(onBack).toHaveBeenCalledOnce();
    press(en['app.close']);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('asks before a task closes on words it would lose', () => {
    const onClose = vi.fn();
    show(
      <PageFrame title="Invite someone" onClose={onClose} dirty>
        <p>the form</p>
      </PageFrame>,
    );
    press(en['app.close']);
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText(en['app.leave.leave']));
    expect(onClose).toHaveBeenCalledOnce();
  });

  it('puts a task’s tab bar away while it is open, and back when it closes', () => {
    const tabs = <nav>the tabs</nav>;
    const open = show(
      <TaskTabs tabs={tabs}>
        <PageFrame title="Add money" onClose={back}>
          <p>amounts</p>
        </PageFrame>
      </TaskTabs>,
    );
    expect(screen.queryByText('the tabs')).toBeNull();
    open.unmount();
    show(
      <TaskTabs tabs={tabs}>
        <PageFrame title="Balance" onBack={back}>
          <p>the balance</p>
        </PageFrame>
      </TaskTabs>,
    );
    expect(screen.getByText('the tabs')).toBeTruthy();
  });

  it('ends a pushed screen’s column with its actions on a computer, never the window’s corner', () => {
    show(
      <PageFrame
        title="Sam Okafor"
        onBack={back}
        primary={<button type="button">Remove from team</button>}
        secondary={<button type="button">Copy the link</button>}
      >
        <p>the role</p>
      </PageFrame>,
      'desktop',
    );
    const content = screen.getByText('the role');
    const primary = screen.getByText('Remove from team');
    expect(
      content.compareDocumentPosition(primary) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Copy the link')).toBeTruthy();
  });

  it('opens a task on a computer as a sheet with the same bar, and no actions while it loads', () => {
    const onClose = vi.fn();
    const sheet = show(
      <PageFrame
        title="Add money"
        onClose={onClose}
        onBack={back}
        primary={<button type="button">Pay $20.00</button>}
      >
        <p>amounts</p>
      </PageFrame>,
      'desktop',
    );
    expect(screen.getAllByText('Add money').length).toBeGreaterThan(0);
    expect(screen.getByText('Pay $20.00')).toBeTruthy();
    expect(screen.getAllByRole('button', { name: en['app.close'] }).length).toBeGreaterThan(0);
    sheet.unmount();
    show(
      <PageFrame
        title="Add money"
        onClose={onClose}
        load="loading"
        primary={<button type="button">Pay $20.00</button>}
      >
        <p>amounts</p>
      </PageFrame>,
      'tablet',
    );
    expect(screen.queryByText('Pay $20.00')).toBeNull();
  });
});

describe('Back and the bar', () => {
  it('draws back as the chevron alone, or with the section it goes to', () => {
    const onPress = vi.fn();
    const alone = show(<Back label="Back" onPress={onPress} />);
    press('Back');
    expect(onPress).toHaveBeenCalledOnce();
    alone.unmount();
    show(<Back label="Back to People" to="People" onPress={onPress} />);
    expect(screen.getByText('People')).toBeTruthy();
    press('Back to People');
    expect(onPress).toHaveBeenCalledTimes(2);
  });

  it('gives a later step of a task its back in Close’s place, and a bar with nothing at the start', () => {
    const onPress = vi.fn();
    const step = show(
      <PageBar task title="Your update" back={{ label: 'Back', onPress }} width="reading" />,
    );
    expect(screen.getByText('Your update')).toBeTruthy();
    press('Back');
    expect(onPress).toHaveBeenCalledOnce();
    step.unmount();
    show(<PageBar title="Search" />);
    expect(screen.getByText('Search')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });
});
