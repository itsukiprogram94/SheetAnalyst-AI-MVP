import type { DatasetAnalysis, ParsedDataset } from '../types/dataset';
import type { NewAnalysisReport, ReportMetric } from '../types/report';
import { formatNumber } from './stats';

export function buildRuleBasedReport(input: {
  userId: string;
  projectId: string | null;
  dataset: ParsedDataset;
  analysis: DatasetAnalysis;
  aiSummary?: string;
}): NewAnalysisReport {
  const topMetric = input.analysis.numericSummaries[0];
  const metrics: ReportMetric[] = input.analysis.numericSummaries.slice(0, 4).map((summary) => ({
    label: summary.column,
    value: formatNumber(summary.sum),
    tone: 'neutral'
  }));

  const leadingCategory = input.analysis.categorySummaries[0]?.values[0];
  const insights = [
    `${input.dataset.rows.length}行、${input.dataset.columns.length}列のデータを解析しました。`,
    topMetric
      ? `${topMetric.column} の合計は ${formatNumber(topMetric.sum)}、平均は ${formatNumber(topMetric.average)} です。`
      : '数値列が少ないため、カテゴリ分布を中心に確認してください。',
    leadingCategory
      ? `${input.analysis.categorySummaries[0].column} では「${leadingCategory.label}」が最も大きいセグメントです。`
      : 'カテゴリ列が少ないため、列名の整理を行うと分析精度が上がります。'
  ];

  const recommendedActions = [
    '合計値だけでなく、日別・カテゴリ別に分解して変化要因を確認してください。',
    '異常値候補がある場合は、入力ミス、キャンペーン、在庫切れなどの業務イベントと照合してください。',
    '次回以降も同じ列名でCSVを出力すると、比較レポートを作りやすくなります。'
  ];

  return {
    user_id: input.userId,
    project_id: input.projectId,
    title: `${input.dataset.name} 分析レポート`,
    dataset_name: input.dataset.name,
    row_count: input.analysis.rowCount,
    column_count: input.analysis.columnCount,
    summary: input.aiSummary?.trim() || insights.join('\n'),
    insights,
    metrics,
    anomalies: input.analysis.anomalies,
    recommended_actions: recommendedActions
  };
}

export function createAiPrompt(dataset: ParsedDataset, analysis: DatasetAnalysis) {
  const compact = {
    datasetName: dataset.name,
    rowCount: analysis.rowCount,
    columnCount: analysis.columnCount,
    numericSummaries: analysis.numericSummaries.slice(0, 8),
    categorySummaries: analysis.categorySummaries.slice(0, 4),
    anomalies: analysis.anomalies
  };

  return [
    'あなたは日本の中小企業向けの優秀なデータアナリストです。',
    '以下のCSV集計結果を読み、経営者が次の行動を決められるように日本語でレポートを書いてください。',
    '出力は5行以内。数値の意味、伸びている領域、注意点、次のアクションを含めてください。',
    JSON.stringify(compact, null, 2)
  ].join('\n\n');
}
