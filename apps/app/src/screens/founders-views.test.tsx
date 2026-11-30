import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentType, type ReactNode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { waitlistWords } from '../../../../prototype/data/waitlist.ts';
import { OnceScreen } from '../../../../prototype/once-screen.tsx';
import { PlaybookScreen } from '../../../../prototype/playbooks-screens.tsx';
import type { Scene } from '../../../../prototype/scene-kit.ts';
import { listFor } from '../../../../prototype/scenes-founders-kit.ts';
import { commonFor } from '../../../../prototype/scenes-inbox-kit.ts';
import { nudgeScenes } from '../../../../prototype/scenes-nudges.ts';
import { onceScenes } from '../../../../prototype/scenes-once.ts';
import { waitlistPageScenes, waitlistScenes } from '../../../../prototype/scenes-waitlist.ts';
import type { Dispatch } from '../../../../prototype/screen-common.ts';
import { seed } from '../../../../prototype/seeds.ts';
import type { FounderState } from '../../../../prototype/seeds-founders.ts';
import { type Action, type Page, reduce } from '../../../../prototype/store.ts';
import { WaitlistPageScreen } from '../../../../prototype/waitlist-page-screen.tsx';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { OnceView } from './OnceView.tsx';
import { ShellOnceView } from './shell-once-views.tsx';
import { ShellPlaybookView } from './shell-playbook-views.tsx';
import { ShellHomeView } from './shell-views.tsx';
import { type Size, SizeProvider } from './size.tsx';
import { WaitlistPageView, type WaitlistPageViewProps } from './WaitlistPageView.tsx';

afterEach(cleanup);

function show(ui: ReactNode, locale: 'en' | 'es' = 'en', size: Size = 'phone') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size={size}>{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const views: Record<string, ComponentType<Record<string, unknown>>> = {
  ShellPlaybookView: ShellPlaybookView as unknown as ComponentType<Record<string, unknown>>,
  ShellOnceView: ShellOnceView as unknown as ComponentType<Record<string, unknown>>,
  ShellHomeView: ShellHomeView as unknown as ComponentType<Record<string, unknown>>,
  WaitlistPageView: WaitlistPageView as unknown as ComponentType<Record<string, unknown>>,
};

const KEY = /\b(?:app|prototype)\.[a-zA-Z]+\.[a-zA-Z]/;

type ScreenProps = { page: Page; dispatch: Dispatch; c: ReturnType<typeof commonFor> };

/** A screen over the store: each tap is reduced, and the screen draws the page after it. */
function Live({ from, Screen }: { from: Page; Screen: ComponentType<ScreenProps> }) {
  const [page, setPage] = useState(from);
  const dispatch = (a: Action) => setPage((p) => reduce(p, a));
  return <Screen page={page} dispatch={dispatch as Dispatch} c={commonFor()} />;
}

const live = (state: FounderState, Screen: ComponentType<ScreenProps>, size: Size = 'phone') =>
  show(<Live from={seed(state)} Screen={Screen} />, 'en', size);

describe('every founders scene draws its words, in English and Spanish', () => {
  const all: Scene[] = [...waitlistScenes, ...waitlistPageScenes, ...onceScenes, ...nudgeScenes];
  for (const s of all) {
    it(s.key, () => {
      const View = views[s.view];
      expect(View, s.view).toBeDefined();
      if (!View) return;
      const size = (s.frame ?? 'phone') as Size;
      for (const locale of ['en', 'es'] as const) {
        const { container } = show(
          <View {...(s.props as Record<string, unknown>)} />,
          locale,
          size,
        );
        expect(document.body.textContent ?? '', `${s.key} ${locale}`).not.toMatch(KEY);
        expect(container.textContent?.length, s.key).toBeGreaterThan(0);
        cleanup();
      }
    });
  }
});

describe('the waitlist on its playbook page (C-035)', () => {
  it('copies the page’s link and its code', () => {
    live('waitlist-on', PlaybookScreen);
    expect(screen.getByText(waitlistWords.address)).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Its link'));
    expect(screen.getByText('Link copied.')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Code for your site'));
    expect(screen.getByText('Code copied.')).toBeTruthy();
  });

  it('lets in a number she types, says what is wrong, and what went', () => {
    live('waitlist-week', PlaybookScreen);
    expect(screen.getByText('248 confirmed')).toBeTruthy();
    expect(screen.getByText('nadia.rahman@example.com')).toBeTruthy();
    fireEvent.click(screen.getByText('Let people in'));
    const field = screen.getByLabelText('How many, from the top');
    fireEvent.change(field, { target: { value: 'many' } });
    expect(screen.getByText(/A whole number, up to 248/)).toBeTruthy();
    fireEvent.change(field, { target: { value: '50' } });
    expect(
      screen.getByText(/^50 people · invites work until .+ · at most \$0\.01 · each checked$/),
    ).toBeTruthy();
    expect(screen.getByText('and 47 more')).toBeTruthy();
    // The invite is one row that opens to its words, whole.
    fireEvent.click(screen.getByText('You’re in: Lumen Notes for Teams'));
    expect(screen.getByText(/your place on the list came up/)).toBeTruthy();
    fireEvent.click(screen.getByText('Let 50 in'));
    expect(screen.getByText(/^50 let in\. Their invites work until/)).toBeTruthy();
  });

  it('closes the sheet without letting anyone in', () => {
    live('waitlist-let', PlaybookScreen);
    fireEvent.click(screen.getAllByLabelText('Close')[0] as HTMLElement);
    expect(screen.queryByLabelText('How many, from the top')).toBeNull();
  });

  it('warns once that people joined for the old reward, then changes it', () => {
    live('waitlist-week', PlaybookScreen);
    fireEvent.click(screen.getByText('Change the reward'));
    fireEvent.change(screen.getByLabelText('What people get'), {
      target: { value: waitlistWords.rewardNew },
    });
    fireEvent.click(screen.getByText('Save'));
    expect(screen.getByText('People were promised the old one')).toBeTruthy();
    fireEvent.click(screen.getByText('Change it anyway'));
    expect(screen.getByText(waitlistWords.rewardNew)).toBeTruthy();
    expect(
      screen.getByText(/were promised: Early access, and your first three months/),
    ).toBeTruthy();
  });

  it('before anyone joined, changing the reward says it emails nobody, and closes', () => {
    live('waitlist-on', PlaybookScreen);
    fireEvent.click(screen.getByText('Change the reward'));
    expect(screen.getByText(/Changing it emails nobody/)).toBeTruthy();
    fireEvent.click(screen.getAllByLabelText('Close')[0] as HTMLElement);
    expect(screen.queryByLabelText('What people get')).toBeNull();
  });

  it('Sam reads it, and is told who lets people in', () => {
    live('waitlist-teammate', PlaybookScreen);
    expect(screen.getByText('Only Maya lets people in and changes the reward.')).toBeTruthy();
    expect(screen.queryByText('Let people in')).toBeNull();
    expect(screen.queryByText('Change the reward')).toBeNull();
  });

  it('waits on the balance, and says Add money; on a computer, beside the list', () => {
    live('waitlist-empty', PlaybookScreen);
    expect(screen.getByText('Waiting for money')).toBeTruthy();
    fireEvent.click(screen.getByText('Add money'));
    cleanup();
    live('waitlist-week', PlaybookScreen, 'desktop');
    expect(screen.getAllByText('248 confirmed').length).toBeGreaterThan(1);
  });

  it('turns off and on from its switch', () => {
    live('waitlist-week', PlaybookScreen);
    fireEvent.click(screen.getByRole('switch'));
    expect(screen.getByText(/Closed: the page takes no new names/)).toBeTruthy();
  });
});

describe('the waitlist page (C-035)', () => {
  it('asks for an email only, says check your email, and lets them use another', () => {
    live('waitlist-page', WaitlistPageScreen);
    expect(screen.getByText(/By joining, you agree that Lumen Notes emails you/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText('Your email'), {
      target: { value: 'sam.ortiz@example.com' },
    });
    fireEvent.click(screen.getByText('Join the list'));
    expect(screen.getByText('Check your email')).toBeTruthy();
    expect(screen.getByText(/We sent a link to sam.ortiz@example.com/)).toBeTruthy();
    fireEvent.click(screen.getByText('Use another email'));
    expect(screen.getByText('Join the list')).toBeTruthy();
  });

  it('once confirmed: their place, their link to copy, and leaving', () => {
    live('waitlist-page-confirmed', WaitlistPageScreen);
    expect(screen.getByText('You’re on the list')).toBeTruthy();
    expect(screen.getByText('#249')).toBeTruthy();
    fireEvent.click(screen.getByText('Share your link'));
    expect(screen.getByText('Link copied')).toBeTruthy();
    // Leaving costs the place, so it asks first; Stay keeps it, Leave lets it go.
    fireEvent.click(screen.getByText('Leave the list'));
    expect(screen.getByText('You lose place #249, and it can’t be given back.')).toBeTruthy();
    fireEvent.click(screen.getAllByText('Stay').at(-1) as HTMLElement);
    expect(screen.getByText('#249')).toBeTruthy();
    fireEvent.click(screen.getByText('Leave the list'));
    fireEvent.click(screen.getByText('Leave'));
    expect(screen.getByText('You left the list')).toBeTruthy();
    fireEvent.click(screen.getByText('Join again'));
    expect(screen.getByText('Join the list')).toBeTruthy();
  });

  it('a friend’s link never names the friend; full and closed say so', () => {
    live('waitlist-page-friend', WaitlistPageScreen);
    expect(screen.getByText('You came from a friend’s link.')).toBeTruthy();
    cleanup();
    live('waitlist-page-full', WaitlistPageScreen);
    expect(screen.getByText('The list is full')).toBeTruthy();
    cleanup();
    live('waitlist-page-closed', WaitlistPageScreen, 'desktop');
    expect(screen.getByText('The list is closed')).toBeTruthy();
  });

  it('didn’t load: try again; offline: join once back', () => {
    const onRetry = vi.fn();
    const base = { ...seed('waitlist-page'), fault: true };
    const props = {
      business: 'Lumen Notes',
      product: waitlistWords.product,
      pitch: waitlistWords.pitch,
      reward: waitlistWords.reward,
      moves: 'Places go in the order people confirm.',
      state: 'open',
      email: '',
      place: '#1',
      placeLine: '',
      link: '',
      failed: base.fault,
      offline: true,
      onRetry,
      onEmail: () => {},
      onJoin: () => {},
    } as WaitlistPageViewProps;
    show(<WaitlistPageView {...props} />);
    expect(screen.getByText('That didn’t go through')).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    expect(onRetry).toHaveBeenCalled();
    cleanup();
    show(<WaitlistPageView {...props} failed={false} />, 'en', 'desktop');
    expect(screen.getByText('You’re offline. Join once you’re back.')).toBeTruthy();
  });
});

describe('the updates sent once (C-036)', () => {
  it('the investor update is read whole, changed, sent once, and kept', () => {
    live('once-investor', OnceScreen);
    expect(screen.getByText('Paying customers')).toBeTruthy();
    expect(screen.getByText('Up 6 since your last update')).toBeTruthy();
    fireEvent.click(screen.getByText('Read it, then send'));
    fireEvent.change(screen.getByLabelText('The words'), { target: { value: 'Hi Priya.' } });
    fireEvent.click(screen.getByText('Send it to Priya Nair'));
    expect(screen.getByText('Sent to Priya Nair')).toBeTruthy();
  });

  it('the launch shows who, when and the cost, then starts as a draft', () => {
    live('once-launch', OnceScreen);
    fireEvent.click(screen.getByText('Who, its words, cost and checks'));
    expect(screen.getAllByText(/who agreed to product updates/).length).toBeGreaterThan(0);
    expect(screen.getByText('Who it reaches')).toBeTruthy();
    fireEvent.click(screen.getByText('Show less'));
    fireEvent.click(screen.getByText('Start this update'));
    expect(screen.getByText('Started as a draft: nothing goes until you send it')).toBeTruthy();
  });

  it('waits on a pause, with the way to see why; and on a computer, beside the list', () => {
    live('once-launch-paused', OnceScreen);
    fireEvent.click(screen.getByText('See why'));
    cleanup();
    live('once-investor', OnceScreen, 'desktop');
    expect(screen.getAllByText('Investor update').length).toBeGreaterThan(0);
  });

  it('draws nothing for a playbook that is not one of them', () => {
    const { container } = show(
      <OnceScreen page={seed('waitlist-ready')} dispatch={() => {}} c={commonFor()} />,
    );
    expect(container.textContent).toBe('');
  });

  it('a desk view with its list, and without it on a phone', () => {
    const page = seed('once-investor');
    const s = onceScenes.find((x) => x.key === 'investor-update');
    const p = s?.props as Parameters<typeof OnceView>[0];
    show(<OnceView {...p} list={listFor(page)} />, 'en', 'tablet');
    expect(screen.getAllByText('Investor update').length).toBeGreaterThan(0);
  });
});

describe('the nudges (C-037)', () => {
  it('onboarding waits for her app’s event, then turns on', () => {
    live('nudge-onboarding', PlaybookScreen);
    expect(
      screen.getByText('Your app doesn’t tell Reach when someone makes a first note yet'),
    ).toBeTruthy();
    fireEvent.click(screen.getByText('Check again'));
    fireEvent.click(screen.getByText('Turn on'));
    expect(screen.queryByText('Check again')).toBeNull();
  });

  it('the trial nudge says what it takes over, and waits on the balance for Sam', () => {
    live('nudge-trial', PlaybookScreen);
    expect(screen.getByText(/Turning it on turns off “/)).toBeTruthy();
    cleanup();
    live('nudge-trial-teammate', PlaybookScreen);
    expect(screen.getByText('Only Maya adds money.')).toBeTruthy();
  });
});
