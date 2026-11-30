import { describe, expect, it } from 'vitest';
import { cellsOf, guessFields, readSheet } from './import-file.ts';

describe('reading a spreadsheet saved as text', () => {
  it('splits commas, quoted commas, doubled quotes and line breaks inside quotes', () => {
    const text = 'a,b\r\n"Nair, Priya","say ""hi"""\n"two\nlines",x';
    expect(cellsOf(text)).toEqual([
      ['a', 'b'],
      ['Nair, Priya', 'say "hi"'],
      ['two\nlines', 'x'],
    ]);
  });

  it('drops a byte-order mark, and reads semicolons and tabs by the first line', () => {
    expect(cellsOf('﻿a;b\n1;2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(cellsOf('a\tb\n1\t2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(cellsOf('only\nrow')).toEqual([['only'], ['row']]);
  });

  it('keeps a last line with no line break, and an empty text has no rows', () => {
    expect(cellsOf('a,b\n1,2')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
    expect(cellsOf('')).toEqual([]);
  });

  it('names a blank or repeated column, trims cells, widens short rows and skips blank lines', () => {
    const sheet = readSheet('Name,,Name\n Ana , x\n\n,,\nBo,y,z,extra\n');
    expect(sheet.headers).toEqual(['Name', 'Column 2', 'Name (2)']);
    expect(sheet.rows).toEqual([
      ['Ana', 'x', ''],
      ['Bo', 'y', 'z'],
    ]);
  });

  it('has no columns in an empty file', () => {
    expect(readSheet('')).toEqual({ headers: [], rows: [] });
  });
});

describe('guessing what the columns are', () => {
  const guess = (text: string) => guessFields(readSheet(text));

  it('reads the beta list as the prototype shows it: Joined is left out', () => {
    expect(
      guess(
        'E-mail,Full name,Mobile no.,Joined,Newsletter\nana@example.com,Ana,555,2026-10-03,yes',
      ),
    ).toEqual(['email', 'name', 'phone', 'none', 'consent']);
  });

  it('guesses each field once, and a signed-up column by its name', () => {
    expect(
      guess('Email,Email 2,Name,Signed up on,Opt-in\na@example.com,b@example.com,A,x,y'),
    ).toEqual(['email', 'none', 'name', 'signedUp', 'consent']);
  });

  it('finds the email column by its cells when no name says so', () => {
    expect(guess('Contact,Who\nana@example.com,Ana\nbo@example.com,Bo')).toEqual(['email', 'none']);
  });

  it('does not find an email in cells that only hold one inside a longer text', () => {
    expect(guess('Contact,Who,When\nPriya Nair <priya.nair@example.com>,Beta,2026-10-03')).toEqual([
      'none',
      'none',
      'none',
    ]);
  });

  it('finds none in a file with no rows or with empty cells under the name', () => {
    expect(guess('Contact')).toEqual(['none']);
    expect(guess('Contact\n\n')).toEqual(['none']);
  });
});
