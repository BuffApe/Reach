import { describe, expect, it } from 'vitest';
import { guessFields, readSheet } from './import-file.ts';
import { xlsxText } from './import-xlsx.ts';
import { xlsxFile } from './test/xlsx.ts';

describe('reading an .xlsx file', () => {
  it('turns the first sheet into the rows a CSV gives, and leaves the other sheets alone', async () => {
    const bytes = xlsxFile(
      [
        ['Email', 'Name', 'Signed up', 'Newsletter', 'Visits'],
        ['ana@example.com', 'Ana Souza', new Date('2026-03-07T00:00:00Z'), true, 3],
        ['bo@example.com', null, null, false, 0],
      ],
      [['Other'], ['sheet']],
    );
    const text = await xlsxText(bytes);
    expect(text).toBe(
      [
        'Email,Name,Signed up,Newsletter,Visits',
        'ana@example.com,Ana Souza,2026-03-07,true,3',
        'bo@example.com,,,false,0',
      ].join('\n'),
    );
    const sheet = readSheet(text);
    expect(sheet.rows).toEqual([
      ['ana@example.com', 'Ana Souza', '2026-03-07', 'true', '3'],
      ['bo@example.com', '', '', 'false', '0'],
    ]);
    expect(guessFields(sheet)).toEqual(['email', 'name', 'signedUp', 'consent', 'none']);
  });

  it('keeps commas, quotes, semicolons and line breaks inside their cell', async () => {
    const tricky = ['Souza, Ana', 'says "hi"', 'a;b;c', 'two\nlines'];
    const text = await xlsxText(xlsxFile([['Name', 'Note', 'Where', 'More'], tricky]));
    const sheet = readSheet(text);
    expect(sheet.headers).toEqual(['Name', 'Note', 'Where', 'More']);
    expect(sheet.rows).toEqual([tricky]);
  });

  it('reads a header that holds semicolons without taking them for the delimiter', () => {
    const sheet = readSheet('"Name; nickname","E;mail;x",Phone\nAna,a@example.com,1\n');
    expect(sheet.headers).toEqual(['Name; nickname', 'E;mail;x', 'Phone']);
    expect(sheet.rows).toEqual([['Ana', 'a@example.com', '1']]);
  });

  it('gives no text for a workbook with nothing in it or for a file that is not a workbook', async () => {
    expect(await xlsxText(xlsxFile([]))).toBe('');
    expect(await xlsxText(new TextEncoder().encode('Email\na@example.com'))).toBe('');
  });
});
