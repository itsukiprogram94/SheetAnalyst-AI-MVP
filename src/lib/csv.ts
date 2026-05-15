import type { ColumnProfile, DataRow, ParsedDataset } from '../types/dataset';

export async function parseCsvFile(file: File): Promise<ParsedDataset> {
  const text = await file.text();
  return parseCsvText(text, file.name);
}

export function parseCsvText(text: string, name = 'sample.csv'): ParsedDataset {
  const records = parseRecords(text);
  if (records.length === 0) throw new Error('CSVにデータがありません。');

  const headers = records[0].map((header, index) => {
    const normalized = header.trim();
    return normalized || `列${index + 1}`;
  });

  const rows = records.slice(1).filter(hasAnyValue).map((record) => {
    const row: DataRow = {};
    headers.forEach((header, index) => {
      row[header] = coerceValue(record[index] ?? '');
    });
    return row;
  });

  return {
    name,
    rows,
    columns: headers,
    profiles: profileColumns(headers, rows)
  };
}

export function createDemoDataset(): ParsedDataset {
  return parseCsvText(
    [
      'date,channel,category,revenue,cost,orders',
      '2026-05-01,Google広告,サプリ,124000,42000,41',
      '2026-05-02,Instagram,化粧品,98000,36000,33',
      '2026-05-03,自然検索,サプリ,152000,12000,52',
      '2026-05-04,Google広告,食品,88000,31000,29',
      '2026-05-05,Instagram,化粧品,176000,52000,61',
      '2026-05-06,自然検索,食品,143000,15000,48',
      '2026-05-07,Google広告,サプリ,219000,65000,74',
      '2026-05-08,Instagram,食品,92000,34000,31',
      '2026-05-09,自然検索,化粧品,188000,14000,64',
      '2026-05-10,Google広告,サプリ,121000,101000,39'
    ].join('\n'),
    'demo-ec-sales.csv'
  );
}

function parseRecords(text: string): string[][] {
  const rows: string[][] = [];
  let current = '';
  let row: string[] = [];
  let inQuotes = false;

  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    const next = text[index + 1];

    if (char === '"' && inQuotes && next === '"') {
      current += '"';
      index += 1;
      continue;
    }

    if (char === '"') {
      inQuotes = !inQuotes;
      continue;
    }

    if (char === ',' && !inQuotes) {
      row.push(current);
      current = '';
      continue;
    }

    if ((char === '\n' || char === '\r') && !inQuotes) {
      if (char === '\r' && next === '\n') index += 1;
      row.push(current);
      rows.push(row);
      row = [];
      current = '';
      continue;
    }

    current += char;
  }

  row.push(current);
  rows.push(row);
  return rows.filter((record) => record.some((value) => value.trim() !== ''));
}

function hasAnyValue(record: string[]) {
  return record.some((value) => value.trim() !== '');
}

function coerceValue(value: string): string | number | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const numberCandidate = Number(trimmed.replace(/,/g, ''));
  if (!Number.isNaN(numberCandidate) && /^-?[\d,]+(\.\d+)?$/.test(trimmed)) {
    return numberCandidate;
  }
  return trimmed;
}

function profileColumns(columns: string[], rows: DataRow[]): ColumnProfile[] {
  return columns.map((name) => {
    const values = rows.map((row) => row[name]).filter((value) => value !== null && value !== '');
    const sampleValues = values.slice(0, 5).map(String);
    const uniqueCount = new Set(values.map(String)).size;

    return {
      name,
      type: detectType(values),
      filledCount: values.length,
      uniqueCount,
      sampleValues
    };
  });
}

function detectType(values: Array<string | number | null>): ColumnProfile['type'] {
  if (values.length === 0) return 'empty';
  const numberCount = values.filter((value) => typeof value === 'number').length;
  if (numberCount / values.length >= 0.8) return 'number';

  const dateCount = values.filter((value) => {
    if (typeof value !== 'string') return false;
    return !Number.isNaN(Date.parse(value));
  }).length;
  if (dateCount / values.length >= 0.8) return 'date';

  return 'text';
}
