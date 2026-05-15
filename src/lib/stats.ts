import type { DataRow, DatasetAnalysis, ParsedDataset } from '../types/dataset';

export function analyzeDataset(dataset: ParsedDataset): DatasetAnalysis {
  const numericColumns = dataset.profiles.filter((profile) => profile.type === 'number').map((p) => p.name);
  const textColumns = dataset.profiles.filter((profile) => profile.type === 'text').map((p) => p.name);
  const dateColumn = dataset.profiles.find((profile) => profile.type === 'date')?.name ?? null;
  const primaryMetricColumn = choosePrimaryMetric(numericColumns);

  const numericSummaries = numericColumns.map((column) => summarizeNumeric(column, dataset.rows));
  const categorySummaries = textColumns.slice(0, 3).map((column) =>
    summarizeCategory(column, dataset.rows, primaryMetricColumn)
  );

  return {
    rowCount: dataset.rows.length,
    columnCount: dataset.columns.length,
    numericSummaries,
    categorySummaries,
    dateColumn,
    primaryMetricColumn,
    anomalies: detectAnomalies(dataset.rows, numericSummaries)
  };
}

export function formatNumber(value: number) {
  return new Intl.NumberFormat('ja-JP', { maximumFractionDigits: 1 }).format(value);
}

function summarizeNumeric(column: string, rows: DataRow[]) {
  const values = rows.map((row) => row[column]).filter((value): value is number => typeof value === 'number');
  const sum = values.reduce((total, value) => total + value, 0);
  const average = values.length ? sum / values.length : 0;

  return {
    column,
    count: values.length,
    sum,
    average,
    min: values.length ? Math.min(...values) : 0,
    max: values.length ? Math.max(...values) : 0
  };
}

function summarizeCategory(column: string, rows: DataRow[], metricColumn: string | null) {
  const map = new Map<string, { count: number; total: number }>();
  rows.forEach((row) => {
    const label = String(row[column] ?? '未分類');
    const current = map.get(label) ?? { count: 0, total: 0 };
    current.count += 1;
    if (metricColumn && typeof row[metricColumn] === 'number') current.total += row[metricColumn];
    map.set(label, current);
  });

  const values = [...map.entries()]
    .map(([label, value]) => ({
      label,
      count: value.count,
      total: metricColumn ? value.total : undefined
    }))
    .sort((a, b) => (b.total ?? b.count) - (a.total ?? a.count))
    .slice(0, 8);

  return { column, values };
}

function choosePrimaryMetric(columns: string[]) {
  const preferred = ['revenue', 'sales', '売上', '金額', 'amount', 'cost', '広告費', 'orders', '注文'];
  return columns.find((column) => preferred.some((keyword) => column.toLowerCase().includes(keyword))) ?? columns[0] ?? null;
}

function detectAnomalies(rows: DataRow[], summaries: ReturnType<typeof summarizeNumeric>[]) {
  const anomalies: DatasetAnalysis['anomalies'] = [];

  summaries.forEach((summary) => {
    if (summary.count < 4) return;
    const thresholdHigh = summary.average * 1.8;
    const thresholdLow = summary.average * 0.2;
    rows.forEach((row, index) => {
      const value = row[summary.column];
      if (typeof value !== 'number') return;
      if (value > thresholdHigh) {
        anomalies.push({
          label: `${summary.column} / ${index + 1}行目`,
          value,
          reason: `平均 ${formatNumber(summary.average)} を大きく上回っています。`
        });
      }
      if (value >= 0 && value < thresholdLow) {
        anomalies.push({
          label: `${summary.column} / ${index + 1}行目`,
          value,
          reason: `平均 ${formatNumber(summary.average)} を大きく下回っています。`
        });
      }
    });
  });

  return anomalies.slice(0, 8);
}
