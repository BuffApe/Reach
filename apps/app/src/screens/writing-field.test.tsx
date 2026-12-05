import { createI18n } from '@buffcore/i18n';
import { I18nProvider } from '@buffcore/i18n/react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { KeyboardSafe, KeyboardSafeSheet } from '../../../../design/components/KeyboardSafe.tsx';
import { WritingField } from '../../../../design/components/WritingField.tsx';
import { emOf, linesFor, SPARE_LINES } from '../../../../design/writing/lines.ts';
import en from '../i18n/en.ts';
import es from '../i18n/es.json' with { type: 'json' };

function show(ui: ReactNode) {
  const translator = createI18n({ catalogs: [{ en, es }], locale: 'en' });
  return render(<I18nProvider translator={translator}>{ui}</I18nProvider>);
}

/** The body's size, and a phone's field: 30 lowercase letters a line at it. */
const fontSize = 15;
const phone = 30 * fontSize * emOf('a') + 1;
const at = (text: string, width = phone, minLines = 3, maxLines = 12) =>
  linesFor({ text, width, fontSize, minLines, maxLines });
/** Her words' lines, and the one empty line under them. */
const words = (lines: number) => lines + SPARE_LINES;

describe('the lines a field she writes in shows (C-134)', () => {
  it('empty, it starts at its least; its hint counts, with no empty line under it', () => {
    expect(at('')).toBe(3);
    expect(at('', phone, 2, 8)).toBe(2);
    const hint = (text: string) =>
      linesFor({ text: '', hint: text, width: phone, fontSize, minLines: 1, maxLines: 8 });
    expect(hint('Reply to Priya…')).toBe(1);
    expect(hint('One\nTwo\nThree')).toBe(3);
  });

  it('one short line stays at its least', () => {
    expect(at('Busy founders.')).toBe(3);
    expect(at('Thanks Priya', phone, 2, 8)).toBe(2);
  });

  it('keeps one empty line under her words, the same in every field, until its most', () => {
    expect(SPARE_LINES).toBe(1);
    expect(at('One line', phone, 1)).toBe(2);
    expect(at('One\nTwo\nThree\nFour', phone, 1)).toBe(words(4));
    expect(at('One\nTwo\nThree\nFour', phone, 3, 4)).toBe(4);
  });

  it('long words wrap by word at the measured width, always rounding up', () => {
    // 30 letters a line: three words of nine, then the fourth wraps.
    expect(at('aaaaaaaaa bbbbbbbbb ccccccccc ddddddddd', phone, 1)).toBe(words(2));
    expect(at('word '.repeat(30).trim(), phone, 1)).toBe(words(5));
    // A word longer than a line is broken across lines.
    expect(at('x'.repeat(61), phone, 1)).toBe(words(3));
  });

  it('each line break starts a line, an empty last one too', () => {
    expect(at('Hi Priya,\n\nThe export is live.\nEvery tag moves over.\n\nMaya')).toBe(words(6));
    expect(at('One\n', phone, 1)).toBe(words(2));
  });

  it('beyond its most it holds there, and scrolls inside', () => {
    expect(at('line\n'.repeat(20), phone, 2, 8)).toBe(8);
    expect(at('word '.repeat(400), phone, 3, Number.POSITIVE_INFINITY)).toBeGreaterThan(12);
  });

  it('a narrow field wraps sooner; before it is measured only line breaks count', () => {
    const text = 'Notes that sort themselves, so you can find them by asking.';
    expect(at(text, phone, 1)).toBe(words(2));
    expect(at(text, phone / 2, 1)).toBe(words(4));
    expect(at(text, 0, 1)).toBe(words(1));
    expect(linesFor({ text, width: 200, fontSize: 0, minLines: 1, maxLines: 9 })).toBe(words(1));
  });

  it('counts each character as wide as Inter draws its kind, a little over', () => {
    // Narrow letters and spaces, the rest of the lowercase, capitals and figures, the widest.
    expect(emOf('i')).toBeLessThan(emOf('t'));
    expect(emOf('t')).toBeLessThan(emOf('a'));
    expect(emOf('a')).toBeLessThan(emOf('A'));
    expect(emOf('É')).toBe(emOf('E'));
    expect(emOf('4')).toBe(emOf('A'));
    expect(emOf('A')).toBeLessThan(emOf('m'));
    // Another script or an emoji counts wider than any Latin letter.
    expect(emOf('語')).toBeGreaterThan(emOf('W'));
    expect(emOf('😀')).toBeGreaterThan(emOf('W'));
    // So capitals wrap sooner than lowercase, and a narrow "illicit" later.
    const one = (text: string, width = 120) =>
      linesFor({ text, width, fontSize, minLines: 1, maxLines: 9 });
    expect(one('the csv export is live', 110)).toBeLessThan(one('THE CSV EXPORT IS LIVE', 110));
    expect(one('illicit illicit illicit')).toBe(words(1));
    expect(one('日本語のテキスト')).toBe(words(2));
  });
});

type Laid = Element & { __reactLayoutHandler?: (e: unknown) => void };

describe('WritingField', () => {
  it('is a multi-line field whose rows grow once it is measured, and Return never sends', () => {
    const onChange = vi.fn();
    const onSubmitKey = vi.fn();
    const text = 'word '.repeat(40).trim();
    const view = show(
      <WritingField
        label="What it says"
        value={text}
        onChange={onChange}
        onSubmitKey={onSubmitKey}
      />,
    );
    const field = screen.getByDisplayValue(text);
    expect(field.tagName).toBe('TEXTAREA');
    const before = Number(field.getAttribute('rows'));
    const laid = [...view.container.querySelectorAll('*')].find(
      (n) => typeof (n as Laid).__reactLayoutHandler === 'function',
    ) as Laid;
    act(() => laid.__reactLayoutHandler?.({ nativeEvent: { layout: { width: 300 } } }));
    expect(Number(field.getAttribute('rows'))).toBeGreaterThan(before);
    fireEvent.keyDown(field, { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(onSubmitKey).not.toHaveBeenCalled();
    fireEvent.change(field, { target: { value: 'Hi\nthere' } });
    expect(onChange).toHaveBeenCalledWith('Hi\nthere');
  });

  it('⌘↵ or Ctrl+Enter is the button’s, only where it is given', () => {
    const onSubmitKey = vi.fn();
    const first = show(<WritingField label="Ask" value="Hi" onSubmitKey={onSubmitKey} />);
    const field = screen.getByDisplayValue('Hi');
    fireEvent.keyDown(field, { key: 'Enter', metaKey: true });
    fireEvent.keyDown(field, { key: 'Enter', ctrlKey: true });
    fireEvent.keyDown(field, { key: 'a', metaKey: true });
    expect(onSubmitKey).toHaveBeenCalledTimes(2);
    first.unmount();
    // Without it (Draft it waits, or a phone's reply), the keys do nothing.
    show(<WritingField label="Ask" value="Hi" />);
    fireEvent.keyDown(screen.getByDisplayValue('Hi'), { key: 'Enter', metaKey: true });
    expect(onSubmitKey).toHaveBeenCalledTimes(2);
  });

  it('counts its hint while empty, so a long hint shows whole; quiet draws no label', () => {
    const view = show(
      <WritingField label="" value="" placeholder={'A hint\non three\nlines'} quiet minLines={1} />,
    );
    expect(view.container.querySelector('textarea')?.getAttribute('rows')).toBe('3');
  });
});

describe('KeyboardSafe (C-134)', () => {
  it('on the web, draws the screen it holds unchanged', () => {
    show(
      <KeyboardSafe>
        <WritingField label="About" value="Hello" onChange={vi.fn()} />
      </KeyboardSafe>,
    );
    expect(screen.getByDisplayValue('Hello')).toBeTruthy();
  });

  it('in a sheet, holds what she writes and the sheet’s action under it', () => {
    const onSave = vi.fn();
    const view = show(
      <KeyboardSafeSheet
        action={
          <button type="button" onClick={onSave}>
            Save
          </button>
        }
      >
        <WritingField label="Reward" value="Three months free" onChange={vi.fn()} />
      </KeyboardSafeSheet>,
    );
    const field = screen.getByDisplayValue('Three months free');
    const save = screen.getByText('Save');
    // The action follows the words, inside the same body that rises with the keyboard.
    expect(field.compareDocumentPosition(save) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(view.container.firstElementChild?.contains(save)).toBe(true);
    fireEvent.click(save);
    expect(onSave).toHaveBeenCalledOnce();
    view.unmount();
    show(
      <KeyboardSafeSheet>
        <WritingField label="Words" value="Read only" />
      </KeyboardSafeSheet>,
    );
    expect(screen.queryByText('Save')).toBeNull();
  });
});
