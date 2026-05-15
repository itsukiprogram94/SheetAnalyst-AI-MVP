export type DataRow = Record<string, string | number | null>;

export type ColumnProfile = {
  name: string;
  type: 'number' | 'date' | 'text' | 'empty';
  filledCount: number;
  uniqueCount: number;
  sampleValues: string[];
};

export type ParsedDataset = {
  name: string;
  rows: DataRow[];
  columns: string[];
  profiles: ColumnProfile[];
};

export type NumericSummary = {
  column: string;
  count: number;
  sum: number;
  average: number;
  min: number;
  max: number;
};

export type CategorySummary = {
  column: string;
  values: Array<{ label: string; count: number; total?: number }>;
};

export type DatasetAnalysis = {
  rowCount: number;
  columnCount: number;
  numericSummaries: NumericSummary[];
  categorySummaries: CategorySummary[];
  dateColumn: string | null;
  primaryMetricColumn: string | null;
  anomalies: Array<{ label: string; value: string | number; reason: string }>;
};
