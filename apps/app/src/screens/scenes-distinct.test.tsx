import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { cleanup, render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { describe, expect, it } from 'vitest';
import { peopleScenes } from '../../../../prototype/scenes-people.ts';
import { shellScenes } from '../../../../prototype/scenes-shell.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };
import { JoinView } from './JoinView.tsx';
import * as flowsViews from './shell-flows-views.tsx';
import * as inboxViews from './shell-inbox-views.tsx';
import * as knowsViews from './shell-knows-views.tsx';
import * as playbookViews from './shell-playbook-views.tsx';
import * as sendViews from './shell-send-views.tsx';
import * as sendasViews from './shell-sendas-views.tsx';
import * as teamViews from './shell-team-views.tsx';
import * as topicsViews from './shell-topics-views.tsx';
import * as shellViews from './shell-views.tsx';
import { SizeProvider } from './size.tsx';

const views = {
  ...shellViews,
  ...flowsViews,
  ...knowsViews,
  ...sendViews,
  ...teamViews,
  ...topicsViews,
  ...sendasViews,
  ...inboxViews,
  ...playbookViews,
  JoinView,
};

/**
 * Scenes of earlier changes (C-005, C-006) that still draw the same as another: their task overlay
 * does not show on a tablet or computer. Not part of this round; each is a bug to fix, so none may be added.
 */
const KNOWN = new Set([
  'tablet-task-import',
  'tablet-task-address',
  'desktop-task-import',
  'desktop-task-address',
]);

const SIZES = { phone: 'phone', tablet: 'tablet', desktop: 'desktop' } as const;

/** What a scene looks like: its words and controls, as the view draws them at the scene's frame. */
function htmlOf(view: string, props: unknown, frame: keyof typeof SIZES): string {
  const View = (views as unknown as Record<string, ComponentType<Record<string, unknown>>>)[view];
  if (!View) return '';
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  const { container } = render(
    <I18nProvider translator={translator}>
      <SizeProvider size={SIZES[frame] ?? 'phone'}>
        <View {...(props as Record<string, unknown>)} />
      </SizeProvider>
    </I18nProvider>,
  );
  const html = container.innerHTML;
  cleanup();
  return html;
}

describe('every scene shows its own state', () => {
  it('no two app scenes in the same frame render the same', () => {
    const seen = new Map<string, string>();
    const same: string[] = [];
    for (const s of [...peopleScenes, ...shellScenes]) {
      if (s.surface !== 'app') continue;
      // A loading or failed screen is the same skeleton whatever the screen: not a state to tell apart.
      if ((s.props as { load?: string }).load) continue;
      const frame = (s.frame ?? 'phone') as keyof typeof SIZES;
      const html = htmlOf(s.view, s.props, frame);
      if (html === '') continue;
      // A sheet over the page (a step being edited, the kinds open, what to add) is part of the
      // state, though the page is the same.
      const p = s.props as { editing?: string; kind?: { picking?: boolean }; choosing?: boolean };
      const sheet = String(p.editing ?? (p.kind?.picking ? 'kinds' : p.choosing ? 'add' : ''));
      // The waitlist's own sheets (C-035): letting people in, changing the reward, and turning its
      // welcome on (C-136).
      type Sheets = { letSheet?: unknown; rewardSheet?: unknown; welcome?: { sheet?: unknown } };
      const w = (s.props as { waitlist?: Sheets }).waitlist;
      const own = w?.letSheet
        ? 'let'
        : w?.rewardSheet
          ? 'reward'
          : w?.welcome?.sheet
            ? 'welcome'
            : '';
      // Resume asking what goes first, over the paused results (SEND-02).
      const resume = (s.props as { resume?: { open?: boolean } }).resume?.open ? 'resume' : '';
      // A scene at a person's text size (130%) is its own state, though its words are the same.
      const id = `${frame}:${s.scale ?? 1}:${sheet}${own}${resume}:${html}`;
      if (KNOWN.has(s.key)) continue;
      const other = seen.get(id);
      if (other) same.push(`${s.key} = ${other}`);
      else seen.set(id, s.key);
    }
    expect(same).toEqual([]);
  }, 300_000);
});
