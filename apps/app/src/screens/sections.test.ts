import { describe, expect, it } from 'vitest';
import { isUpdateTask, SECTION_PATH, sectionOf } from './sections.ts';

describe('sectionOf', () => {
  it('finds each section from its own path', () => {
    for (const [section, path] of Object.entries(SECTION_PATH)) {
      expect(sectionOf(path)).toBe(section);
    }
  });

  it('keeps a screen pushed over More inside More', () => {
    expect(sectionOf('/balance')).toBe('more');
    expect(sectionOf('/settings')).toBe('more');
  });

  it('keeps the flows screens inside Reaches', () => {
    for (const path of ['/flows', '/flows/new', '/flows/abc'])
      expect(sectionOf(path)).toBe('reaches');
  });

  it('keeps Templates inside Reaches, where flows are', () => {
    for (const path of ['/flows/templates', '/flows/templates/new', '/flows/templates/abc'])
      expect(sectionOf(path)).toBe('reaches');
  });

  it('falls back to Home for a path it does not know', () => {
    expect(sectionOf('/nowhere')).toBe('home');
  });
});

describe('isUpdateTask', () => {
  it('is the draft, its card and its people, never the list or the results', () => {
    for (const path of ['/flows/send/u1', '/flows/send/u1/card', '/flows/send/u1/people/'])
      expect(isUpdateTask(path)).toBe(true);
    for (const path of ['/flows/send', '/flows/send/', '/flows/send/u1/results', '/flows/u1'])
      expect(isUpdateTask(path)).toBe(false);
  });
});
