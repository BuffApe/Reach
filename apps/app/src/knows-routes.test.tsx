// More › What Reach knows (C-030): the approved views, wired to `knowledge`'s documents. The shell
// and the API client are doubles; what the routes ask of the API and where they go is tested.
import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import en from './i18n/en.ts';
import es from './i18n/es.json' with { type: 'json' };
import { setErased } from './screens/knows-erased.ts';
import { SizeProvider } from './screens/size.tsx';

const nav = vi.hoisted(() => ({
  push: vi.fn(),
  back: vi.fn(),
  replace: vi.fn(),
  canGoBack: vi.fn(() => true),
  search: {} as Record<string, string>,
}));
const sdk = vi.hoisted(() => ({
  /** What each read answers, and what each action answers when it works, by route name. */
  answers: {} as Record<string, unknown>,
  replies: {} as Record<string, unknown>,
  /** Each read the routes made: its route's name and what it asked. */
  asked: [] as [string, unknown][],
  loading: false,
  /** An action that never answers. */
  hold: false,
  /** The names of the routes whose call failed. */
  failed: [] as string[],
  mutate: vi.fn(),
  reset: vi.fn(),
  refetch: vi.fn(),
}));
/** The file she picks, or none. */
const file = vi.hoisted(() => ({
  picked: null as { name: string; text: string } | null,
  /** Whether a file can be chosen here: the web, not the phone apps. */
  can: true,
}));

vi.mock('expo-router', () => ({
  router: nav,
  useLocalSearchParams: () => nav.search,
}));
vi.mock('@buffcore/app-shell', () => ({ useShell: () => ({ api: {} }) }));
vi.mock('@buffcore/sdk/react', () => ({
  useRoute: (_client: unknown, route: { name: string }, input: unknown) => {
    sdk.asked.push([route.name, input]);
    return {
      data: sdk.answers[route.name],
      isPending: sdk.loading,
      isError: sdk.failed.includes(route.name),
      refetch: sdk.refetch,
    };
  },
  useAction: (_client: unknown, route: { name: string }) => ({
    mutate: (
      input: unknown,
      options?: {
        onSuccess?: (answer: unknown) => void;
        onError?: (error: unknown) => void;
        onSettled?: () => void;
      },
    ) => {
      sdk.mutate(route.name, input);
      if (sdk.hold) return;
      if (sdk.failed.includes(route.name)) options?.onError?.(new Error('failed'));
      else options?.onSuccess?.(sdk.replies[route.name]);
      options?.onSettled?.();
    },
    isPending: false,
    isError: sdk.failed.includes(route.name),
    reset: sdk.reset,
  }),
}));
vi.mock('./screens/pick-text.ts', () => ({
  canPickTextFile: () => file.can,
  pickTextFile: () => Promise.resolve(file.picked),
}));

function show(ui: ReactNode, locale: 'en' | 'es' = 'en') {
  const translator = createI18n({ catalogs: [{ en, es }], locale });
  return render(
    <I18nProvider translator={translator}>
      <SizeProvider size="phone">{ui}</SizeProvider>
    </I18nProvider>,
  );
}

const doc = (
  id: string,
  kind: string,
  title: string,
  text: string,
  source: string,
  createdAt = '2026-11-14T12:00:00Z',
) => ({ id, type: 'document', kind, title, text, source, subject: null, edited: false, createdAt });

const about = doc('d1', 'website', 'Lumen Notes', 'Notes that sort themselves.', 'website');
const tone = doc('d2', 'tone', 'Tone', 'Friendly and plain', 'website');
const question = doc(
  'd3',
  'website',
  'Does it work offline?',
  'People ask this. Add the answer so Reach can reply.',
  'website',
);
const plans = doc(
  'd4',
  'file',
  'Pricing and plans',
  'Three plans.',
  'file:pricing-and-plans.txt',
  '2026-11-17T12:00:00Z',
);
const holidays = doc(
  'd5',
  'fact',
  'We are closed on public holidays.',
  'We are closed on public holidays.',
  'sentence',
  '2026-11-17T12:00:00Z',
);
const answered = doc('d6', 'website', 'Lumen Notes', 'Notes for teams.', 'answers');

/** What `knowledge` lists, newest first. */
const give = (...newestFirst: unknown[]) => {
  sdk.answers.list = { items: newestFirst, nextCursor: null };
};
const kept = (id: string) => ({ status: 'kept', reason: null, item: { id } });
const settle = () => new Promise((done) => setTimeout(done));

beforeEach(() => {
  vi.clearAllMocks();
  nav.search = {};
  nav.canGoBack.mockReturnValue(true);
  sdk.answers = {};
  sdk.replies = { move_site: { moved: false } };
  sdk.asked = [];
  sdk.loading = false;
  sdk.hold = false;
  sdk.failed = [];
  file.picked = null;
  file.can = true;
  setErased(null);
});

describe('/more/brain', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Brain } = await import('./app/more/brain/index.tsx');
    return show(<Brain />, locale);
  };

  it('lists what Reach learned first and what she added after, and opens one', async () => {
    give(holidays, plans, question, tone, about);
    await open();
    const text = document.body.textContent ?? '';
    const at = (words: string) => text.indexOf(words);
    expect(at('Lumen Notes')).toBeGreaterThan(-1);
    expect(at('Lumen Notes')).toBeLessThan(at('How you sound'));
    expect(at('How you sound')).toBeLessThan(at('Does it work offline?'));
    expect(at('Does it work offline?')).toBeLessThan(at('Pricing and plans'));
    expect(at('Pricing and plans')).toBeLessThan(at('Something you told Reach'));
    expect(screen.getByText('Friendly and plain')).toBeTruthy();
    expect(sdk.asked).toContainEqual(['list', { query: { type: 'document', limit: 100 } }]);
    fireEvent.click(screen.getByText('Pricing and plans'));
    expect(nav.push).toHaveBeenCalledWith('/more/brain/d4');
  });

  it('has what the last draft used and the approved answers empty until replies exist', async () => {
    give(about);
    await open();
    expect(screen.getByText('Answers you approved')).toBeTruthy();
    expect(screen.getByText(/None yet\. When you approve a reply/)).toBeTruthy();
    expect(screen.queryByText('What it used last')).toBeNull();
  });

  it('says plainly there is nothing yet', async () => {
    give();
    await open();
    expect(screen.getByText(/hasn't learned anything about your business yet/)).toBeTruthy();
  });

  it('moves what the website read gave in when it opens, once, and lists again when it moved', async () => {
    give(about);
    await open();
    expect(sdk.mutate).toHaveBeenCalledTimes(1);
    expect(sdk.mutate).toHaveBeenCalledWith('move_site', { body: {} });
    expect(sdk.refetch).not.toHaveBeenCalled();

    sdk.replies.move_site = { moved: true };
    await open();
    expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('waits for the move before it shows the list, and shows it when the move fails', async () => {
    give(about);
    sdk.hold = true;
    const waiting = await open();
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    expect(screen.queryByText('Notes that sort themselves.')).toBeNull();
    waiting.unmount();

    sdk.hold = false;
    sdk.failed = ['move_site'];
    await open();
    expect(screen.getByText('Notes that sort themselves.')).toBeTruthy();
  });

  it('says it is getting ready while the list loads', async () => {
    sdk.loading = true;
    await open();
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
  });

  it('adds a fact on its own screen', async () => {
    give(about);
    await open();
    fireEvent.click(screen.getByText('Add a fact in a sentence'));
    expect(nav.push).toHaveBeenCalledWith('/more/brain/fact');
  });

  it('offers no "Add a document" where a file cannot be chosen, and the fact stays the one action', async () => {
    give(about);
    file.can = false;
    await open();
    expect(screen.queryByText('Add a document')).toBeNull();
    expect(screen.getByText('Add a fact in a sentence')).toBeTruthy();
  });

  it('adds the text file she picks as a document named after it, and nothing when she picks none', async () => {
    give(about);
    await open();
    fireEvent.click(screen.getByText('Add a document'));
    await settle();
    expect(sdk.mutate).not.toHaveBeenCalledWith('remember', expect.anything());

    file.picked = { name: 'Pricing and plans.txt', text: 'Three plans.' };
    fireEvent.click(screen.getByText('Add a document'));
    await waitFor(() =>
      expect(sdk.mutate).toHaveBeenCalledWith('remember', {
        body: {
          type: 'document',
          kind: 'file',
          title: 'Pricing and plans',
          text: 'Three plans.',
          source: 'file:Pricing and plans.txt',
        },
      }),
    );
  });

  it('offers Undo for what she just erased, and puts the same words back', async () => {
    give(about);
    setErased({
      label: 'Pricing and plans',
      again: {
        type: 'document',
        kind: 'file',
        title: 'Pricing and plans',
        text: 'Three plans.',
        source: 'file:pricing-and-plans.txt',
      },
    });
    sdk.replies.remember = kept('d9');
    await open();
    expect(screen.getByText('Pricing and plans is gone for good.')).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(sdk.mutate).toHaveBeenCalledWith('remember', {
      body: {
        type: 'document',
        kind: 'file',
        title: 'Pricing and plans',
        text: 'Three plans.',
        source: 'file:pricing-and-plans.txt',
      },
    });
    expect(nav.push).toHaveBeenCalledWith('/more/brain/d9');
    expect(screen.queryByText('Pricing and plans is gone for good.')).toBeNull();
  });

  it('stays on the list when what Undo put back was refused, and drops the offer on leaving', async () => {
    give(about);
    setErased({
      label: 'Pricing',
      again: {
        type: 'document',
        kind: 'price',
        title: 'Pricing',
        text: 'Free.',
        source: 'website',
      },
    });
    sdk.replies.remember = { status: 'refused', reason: 'card', item: null };
    const first = await open();
    fireEvent.click(screen.getByText('Undo'));
    expect(nav.push).not.toHaveBeenCalled();
    first.unmount();

    setErased({
      label: 'Pricing',
      again: {
        type: 'document',
        kind: 'price',
        title: 'Pricing',
        text: 'Free.',
        source: 'website',
      },
    });
    const second = await open();
    second.unmount();
    await open();
    expect(screen.queryByText('Pricing is gone for good.')).toBeNull();
  });

  it.each([
    ['the list did not load', 'list'],
    ['the document could not be added', 'remember'],
  ])('offers to try again when %s', async (_why, failing) => {
    give(about);
    sdk.failed = [failing];
    await open();
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    if (failing === 'remember') expect(sdk.reset).toHaveBeenCalledOnce();
    else expect(sdk.refetch).toHaveBeenCalledOnce();
  });

  it('goes back, or to More when there is nowhere to go back to', async () => {
    give(about);
    await open();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more');
  });

  it('says it in Spanish', async () => {
    give(answered);
    await open('es');
    expect(screen.getByText('Agregar un documento')).toBeTruthy();
    expect(screen.getByText('Notes for teams.')).toBeTruthy();
  });
});

describe('/more/brain/[id]', () => {
  const open = async (id: string, locale: 'en' | 'es' = 'en') => {
    nav.search = { id };
    const { default: Item } = await import('./app/more/brain/[id].tsx');
    return show(<Item />, locale);
  };

  it('shows its words and where it came from, in her words', async () => {
    give(plans, answered, about);
    const first = await open('d1');
    expect(screen.getByText('Notes that sort themselves.')).toBeTruthy();
    expect(screen.getByText('From your website, Nov 14, 2026')).toBeTruthy();
    first.unmount();
    const second = await open('d6');
    expect(screen.getByText('From your answers, Nov 14, 2026')).toBeTruthy();
    second.unmount();
    const third = await open('d4');
    expect(screen.getByText('From pricing-and-plans.txt, Nov 17, 2026')).toBeTruthy();
    third.unmount();
    give(holidays);
    await open('d5');
    expect(screen.getByText('Something you told Reach')).toBeTruthy();
    expect(screen.getByText('You told Reach, Nov 17, 2026')).toBeTruthy();
    expect(sdk.asked).toContainEqual(['list', { query: { type: 'document', limit: 100 } }]);
  });

  it('changes her words in place, and cancels without a change', async () => {
    give(about);
    await open('d1');
    fireEvent.click(screen.getByText('Change it'));
    const field = screen.getByLabelText('What Reach should know');
    expect((field as HTMLInputElement).value).toBe('Notes that sort themselves.');
    fireEvent.click(screen.getByText('Cancel'));
    expect(screen.getByText('Change it')).toBeTruthy();
    expect(sdk.mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('Change it'));
    fireEvent.change(screen.getByLabelText('What Reach should know'), {
      target: { value: '   ' },
    });
    fireEvent.click(screen.getByText('Save'));
    expect(sdk.mutate).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('What Reach should know'), {
      target: { value: '  Notes that sort themselves, fast.  ' },
    });
    fireEvent.click(screen.getByText('Save'));
    expect(sdk.mutate).toHaveBeenCalledWith('update', {
      params: { id: 'd1' },
      body: { text: 'Notes that sort themselves, fast.' },
    });
    expect(screen.getByText('Change it')).toBeTruthy();
  });

  it('erases at once, goes back to the list, and the list offers Undo with the same words', async () => {
    give(plans, about);
    sdk.replies.forget = { forgotten: 1 };
    const item = await open('d4');
    fireEvent.click(screen.getByText('Erase'));
    expect(sdk.mutate).toHaveBeenCalledWith('forget', { body: { id: 'd4' } });
    expect(nav.back).toHaveBeenCalledOnce();
    item.unmount();

    sdk.replies.remember = kept('d9');
    const { default: Brain } = await import('./app/more/brain/index.tsx');
    show(<Brain />);
    expect(screen.getByText('Pricing and plans is gone for good.')).toBeTruthy();
    fireEvent.click(screen.getByText('Undo'));
    expect(sdk.mutate).toHaveBeenCalledWith('remember', {
      body: {
        type: 'document',
        kind: 'file',
        title: 'Pricing and plans',
        text: 'Three plans.',
        source: 'file:pricing-and-plans.txt',
      },
    });
  });

  it('goes to the list after an erase when there is nothing to go back to', async () => {
    give(holidays);
    nav.canGoBack.mockReturnValue(false);
    await open('d5');
    fireEvent.click(screen.getByText('Erase'));
    expect(nav.replace).toHaveBeenCalledWith('/more/brain');
    expect(nav.back).not.toHaveBeenCalled();
  });

  it('goes to the list when what it was asked for is not there', async () => {
    give(about);
    await open('gone');
    expect(nav.replace).toHaveBeenCalledWith('/more/brain');
    expect(screen.queryByText('Where it came from')).toBeNull();
  });

  it('says it is getting ready while it loads', async () => {
    sdk.loading = true;
    await open('d1');
    expect(screen.getByRole('progressbar', { name: 'One moment' })).toBeTruthy();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it.each([
    ['it did not load', 'list'],
    ['the change was not saved', 'update'],
    ['it could not be erased', 'forget'],
  ])('offers to try again when %s', async (_why, failing) => {
    give(about);
    sdk.failed = [failing];
    await open('d1');
    expect(screen.getByText("That didn't load")).toBeTruthy();
    fireEvent.click(screen.getByText('Try again'));
    if (failing === 'list') expect(sdk.refetch).toHaveBeenCalledOnce();
    else expect(sdk.reset).toHaveBeenCalledOnce();
  });

  it('goes back, or to the list when there is nowhere to go back to', async () => {
    give(about);
    await open('d1');
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more/brain');
  });

  it('says it in Spanish', async () => {
    give(about);
    await open('d1', 'es');
    expect(screen.getByText('Cambiarlo')).toBeTruthy();
    expect(screen.getByText(/^De tu sitio web, 14 nov\.? 2026$/)).toBeTruthy();
  });
});

describe('/more/brain/fact', () => {
  const open = async (locale: 'en' | 'es' = 'en') => {
    const { default: Fact } = await import('./app/more/brain/fact.tsx');
    return show(<Fact />, locale);
  };
  const write = (words: string) =>
    fireEvent.change(screen.getByLabelText('Your sentence'), { target: { value: words } });

  it('keeps her sentence as a fact that says she told Reach, and opens it', async () => {
    sdk.replies.remember = kept('f1');
    await open();
    write('  We are closed on public holidays.  ');
    fireEvent.click(screen.getByText('Add it'));
    expect(sdk.mutate).toHaveBeenCalledWith('remember', {
      body: {
        type: 'document',
        kind: 'fact',
        title: 'We are closed on public holidays.',
        text: 'We are closed on public holidays.',
        source: 'sentence',
      },
    });
    expect(nav.replace).toHaveBeenCalledWith('/more/brain/f1');
  });

  it('names a long sentence by its first words, and keeps all of it', async () => {
    sdk.replies.remember = kept('f2');
    await open();
    const long = `${'We answer every message within one working day. '.repeat(3)}Thank you.`;
    write(long);
    fireEvent.click(screen.getByText('Add it'));
    const call = sdk.mutate.mock.calls[0] as [string, { body: { title: string; text: string } }];
    expect(call[1].body.text).toBe(long);
    expect(call[1].body.title.length).toBeLessThanOrEqual(60);
    expect(call[1].body.title.endsWith('…')).toBe(true);
  });

  it('keeps nothing without words, and stays when it was refused', async () => {
    await open();
    write('   ');
    fireEvent.click(screen.getByText('Add it'));
    expect(sdk.mutate).not.toHaveBeenCalled();

    sdk.replies.remember = { status: 'refused', reason: 'card', item: null };
    write('Hello.');
    fireEvent.click(screen.getByText('Add it'));
    expect(sdk.mutate).toHaveBeenCalledOnce();
    expect(nav.replace).not.toHaveBeenCalled();
  });

  it('offers to try again when it could not be kept', async () => {
    sdk.failed = ['remember'];
    await open();
    fireEvent.click(screen.getByText('Try again'));
    expect(sdk.reset).toHaveBeenCalledOnce();
  });

  it('goes back, or to the list when there is nowhere to go back to', async () => {
    await open();
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.back).toHaveBeenCalledOnce();
    nav.canGoBack.mockReturnValue(false);
    fireEvent.click(screen.getByLabelText('Back'));
    expect(nav.replace).toHaveBeenCalledWith('/more/brain');
  });

  it('says it in Spanish', async () => {
    await open('es');
    expect(screen.getByLabelText('Tu frase')).toBeTruthy();
  });
});
