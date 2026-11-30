import { readSheet } from 'read-excel-file/universal';

/** One cell as the words a CSV holds: a day as year-month-day, a yes as true, an empty cell as nothing. */
function cellText(cell: unknown): string {
  if (cell === null || cell === undefined) return '';
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell);
}

/** A cell that holds a delimiter, a quote or a line break goes in quotes, with its quotes doubled. */
const quoted = (text: string) =>
  /[",;\t\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;

/**
 * The first sheet of an `.xlsx` file as the CSV text the import reads (C-109): its first row names the
 * columns, as it does in a CSV, and everything after is C-008's. A workbook with nothing in it, or
 * a file that is not a workbook, gives no text, which the import refuses like an empty CSV.
 */
export async function xlsxText(file: Blob | ArrayBuffer | ArrayBufferView): Promise<string> {
  try {
    const rows = await readSheet(file);
    return rows.map((row) => row.map((cell) => quoted(cellText(cell))).join(',')).join('\n');
  } catch {
    return '';
  }
}
