'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Button } from '@voxera/ui';
import { publishingApi } from '../../lib/api/publishing';
import { useQueryClient } from '@tanstack/react-query';

function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ',') {
      row.push(cell);
      cell = '';
    } else if (char === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (char !== '\r') cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((line) => line.some((value) => value.trim()));
}

export function CsvImport() {
  const queryClient = useQueryClient();
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [busy, setBusy] = React.useState(false);
  const [summary, setSummary] = React.useState<string | null>(null);
  const [errors, setErrors] = React.useState<Array<{ row: number; message: string }>>([]);

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setSummary(null);
    setErrors([]);
    const table = parseCsv(await file.text());
    if (table.length === 0) {
      setSummary('The file has no posts.');
      return;
    }
    const header = table[0].map((cell) => cell.trim().toLowerCase());
    const hasHeader = header[0] === 'text';
    const data = hasHeader ? table.slice(1) : table;
    if (data.length === 0) {
      setSummary('The file has no posts.');
      return;
    }
    const indexOf = (name: string, fallback: number) => {
      const found = hasHeader ? header.indexOf(name) : -1;
      return found >= 0 ? found : fallback;
    };
    const textAt = indexOf('text', 0);
    const dateAt = indexOf('date', 1);
    const timeAt = indexOf('time', 2);
    const zoneAt = indexOf('timezone', 3);
    const accountAt = indexOf('accountid', 4);
    const limited = data.slice(0, 50);
    const rows = limited.map((line) => ({
      text: (line[textAt] || '').trim(),
      date: (line[dateAt] || '').trim(),
      time: (line[timeAt] || '').trim(),
      timezone: (line[zoneAt] || 'UTC').trim() || 'UTC',
      accountId: (line[accountAt] || '').trim(),
    }));
    setBusy(true);
    try {
      const result = await publishingApi.importSchedule(rows);
      const extra = data.length > 50 ? ` ${data.length - 50} rows after the first 50 were left out.` : '';
      setSummary(`${result.scheduled} scheduled.${extra}`);
      setErrors(result.errors || []);
      if (result.scheduled > 0) {
        await queryClient.invalidateQueries({ queryKey: ['organizations'] });
      }
    } catch (error) {
      setSummary(error instanceof Error ? error.message : 'The file could not be scheduled.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white"><T k="ui.calendarCsvImport.spreadsheet" /></h2>
          <p className="mt-1 text-xs text-slate-500">
            <T k="ui.calendarCsvImport.columnsTextDateTimeTimezone" />
          </p>
        </div>
        <div>
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              void onFile(file);
            }}
          />
          <Button size="sm" variant="outline" type="button" isLoading={busy} onClick={() => fileRef.current?.click()}>
            <T k="ui.calendarCsvImport.uploadCsv" />
          </Button>
        </div>
      </div>
      {summary ? <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{summary}</p> : null}
      {errors.length > 0 ? (
        <ul className="mt-2 space-y-1 text-xs text-slate-500">
          {errors.map((error) => (
            <li key={`${error.row}-${error.message}`}>
              <T k="ui.calendarCsvImport.row" />{' '}{error.row}: {error.message}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
