import { beforeEach, describe, expect, it, vi } from 'vitest';

const opened = vi.hoisted(() => [] as string[]);
vi.mock('./open-page.ts', () => ({ openPage: (url: string) => opened.push(url) }));

import { writeToUs } from './write-to-us.ts';

describe('Write to us (C-130)', () => {
  beforeEach(() => {
    opened.length = 0;
  });

  it('opens a mail to the address Reach was given', () => {
    writeToUs('support@buffape.com');
    expect(opened).toEqual(['mailto:support@buffape.com']);
  });

  it('opens nothing when there is no address', () => {
    writeToUs('');
    expect(opened).toEqual([]);
  });
});
