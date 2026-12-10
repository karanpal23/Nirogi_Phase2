import { saveBlob } from './download';

/**
 * Escapes one field per RFC 4180: wrap in quotes and double any embedded quote if
 * the value contains a comma, quote, or newline. Everything else is passed through
 * as-is so numeric columns stay unquoted.
 */
function escapeCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  const s = String(value);
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

/**
 * Serializes {@code rows} to CSV and triggers a browser download. Header row is
 * required so every download is self-describing; a UTF-8 BOM is prepended so Excel
 * on Windows opens Unicode content correctly. Filename should already carry the
 * {@code .csv} extension.
 */
export function downloadCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const lines = [headers.map(escapeCell).join(',')];
  for (const row of rows) {
    lines.push(row.map(escapeCell).join(','));
  }
  const body = '﻿' + lines.join('\r\n');
  saveBlob(new Blob([body], { type: 'text/csv;charset=utf-8' }), filename);
}
